import Foundation
import Capacitor

/// Capacitor plugin "CloudBackup" (src/lib/cloud.ts): copies of the log in the climber's own iCloud Drive, folder DYNOMARK.
/// Nothing happens until the climber turns it on. Needs the iCloud Documents capability (container iCloud.com.studiovektor.dynomark).
@objc(CloudBackupPlugin)
public class CloudBackupPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "CloudBackupPlugin"
    public let jsName = "CloudBackup"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "available", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "list", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "put", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "remove", returnType: CAPPluginReturnPromise),
    ]

    private let queue = DispatchQueue(label: "dynomark.cloud", qos: .utility)

    /// Documents folder of the container; nil when iCloud Drive is off or signed out. May block: never call on the main thread.
    private func root() -> URL? {
        guard FileManager.default.ubiquityIdentityToken != nil,
              let base = FileManager.default.url(forUbiquityContainerIdentifier: nil) else { return nil }
        let docs = base.appendingPathComponent("Documents", isDirectory: true)
        try? FileManager.default.createDirectory(at: docs, withIntermediateDirectories: true)
        return docs
    }

    /// Only plain names, or names inside "media/".
    private func safe(_ name: String) -> Bool {
        name.range(of: "^(media/)?[A-Za-z0-9._-]+$", options: .regularExpression) != nil && !name.contains("..")
    }

    private func fileURL(_ s: String) -> URL? {
        if let u = URL(string: s), u.isFileURL { return u }
        return s.hasPrefix("/") ? URL(fileURLWithPath: s) : nil
    }

    @objc func available(_ call: CAPPluginCall) {
        queue.async { call.resolve(["available": self.root() != nil]) }
    }

    @objc func list(_ call: CAPPluginCall) {
        let folder = call.getString("folder") ?? ""
        queue.async {
            guard let root = self.root(), folder.isEmpty || folder == "media" else { call.resolve(["files": []]); return }
            let dir = folder.isEmpty ? root : root.appendingPathComponent(folder, isDirectory: true)
            let keys: [URLResourceKey] = [.fileSizeKey, .contentModificationDateKey, .isDirectoryKey]
            let urls = (try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: keys)) ?? []
            let iso = ISO8601DateFormatter()
            var out: [[String: Any]] = []
            for u in urls {
                var name = u.lastPathComponent
                // Not downloaded yet: iCloud keeps a placeholder called ".name.icloud".
                if name.hasPrefix("."), name.hasSuffix(".icloud") {
                    name = String(name.dropFirst().dropLast(".icloud".count))
                }
                let v = try? u.resourceValues(forKeys: Set(keys))
                if v?.isDirectory == true || name.hasPrefix(".") { continue }
                out.append(["name": name, "size": v?.fileSize ?? 0, "modified": iso.string(from: v?.contentModificationDate ?? Date(timeIntervalSince1970: 0))])
            }
            call.resolve(["files": out])
        }
    }

    @objc func put(_ call: CAPPluginCall) {
        guard let name = call.getString("name"), safe(name), let s = call.getString("uri"), let from = fileURL(s) else { call.reject("bad-name"); return }
        queue.async {
            guard let root = self.root() else { call.reject("unavailable"); return }
            let to = root.appendingPathComponent(name)
            do {
                try FileManager.default.createDirectory(at: to.deletingLastPathComponent(), withIntermediateDirectories: true)
                try self.coordinatedCopy(from: from, to: to, writing: true)
                call.resolve()
            } catch { call.reject(error.localizedDescription) }
        }
    }

    @objc func get(_ call: CAPPluginCall) {
        guard let name = call.getString("name"), safe(name), let s = call.getString("uri"), let to = fileURL(s) else { call.reject("bad-name"); return }
        queue.async {
            guard let root = self.root() else { call.reject("unavailable"); return }
            let from = root.appendingPathComponent(name)
            do {
                try? FileManager.default.startDownloadingUbiquitousItem(at: from)
                try self.coordinatedCopy(from: from, to: to, writing: false)
                call.resolve()
            } catch { call.reject(error.localizedDescription) }
        }
    }

    @objc func remove(_ call: CAPPluginCall) {
        guard let name = call.getString("name"), safe(name) else { call.reject("bad-name"); return }
        queue.async {
            guard let root = self.root() else { call.reject("unavailable"); return }
            try? FileManager.default.removeItem(at: root.appendingPathComponent(name))
            call.resolve()
        }
    }

    /// `writing`: the iCloud side is the destination; otherwise it is the source (the read waits for the download).
    private func coordinatedCopy(from: URL, to: URL, writing: Bool) throws {
        var coordError: NSError?
        var failure: Error?
        let copy: (URL, URL) -> Void = { src, dst in
            do {
                // Copy beside the destination first, so a failed copy never destroys the version already there.
                let tmp = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
                try FileManager.default.copyItem(at: src, to: tmp)
                if FileManager.default.fileExists(atPath: dst.path) {
                    _ = try FileManager.default.replaceItemAt(dst, withItemAt: tmp)
                } else {
                    try FileManager.default.moveItem(at: tmp, to: dst)
                }
            } catch { failure = error }
        }
        let c = NSFileCoordinator()
        if writing {
            c.coordinate(writingItemAt: to, options: .forReplacing, error: &coordError) { copy(from, $0) }
        } else {
            c.coordinate(readingItemAt: from, options: [], error: &coordError) { copy($0, to) }
        }
        if let e = coordError ?? failure { throw e }
    }
}
