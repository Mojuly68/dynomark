import { countryName } from './gymdir';

/** The address on the public support page. */
const SUPPORT = 'mo.elkhalloufi@studio-vektor.com';

/** A mail link the climber reads and sends themselves; nothing goes out on its own. */
export const mailSupport = (subject: string, lines: string[]) =>
  'mailto:' + SUPPORT + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(lines.join('\n'));

export const problemLink = () => mailSupport('DYNOMARK problem', ['What happened:', '', '', 'Device (remove if you prefer): ' + navigator.userAgent]);

export const gymRequestLink = (g: { name: string; city?: string; region?: string; cc?: string; address?: string; website?: string }) =>
  mailSupport('DYNOMARK gym request: ' + g.name.trim(), [
    'Please add this gym to the list.', '',
    'Name: ' + g.name.trim(),
    'City: ' + (g.city?.trim() ?? ''),
    'State or region: ' + (g.region?.trim() ?? ''),
    'Country: ' + (g.cc ? countryName(g.cc) : ''),
    'Address: ' + (g.address?.trim() ?? ''),
    'Website: ' + (g.website?.trim() ?? ''),
  ]);
