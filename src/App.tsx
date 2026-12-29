import { lazy, Suspense, useEffect } from 'react';
import { StoreProvider } from './store/Store';
import { ToastProvider } from './components/Toast';
import { Layout } from './components/Layout';
import { useRoute } from './lib/router';
import { hideLaunch } from './lib/pwa';
import { ALL_FREE, UpsellProvider, useProSync } from './lib/pro';
import { CREW_ON, CrewProvider } from './crew/CrewProvider';
import { PARTNERS_ON } from './partners/api';
import { NearbyProvider } from './crew/Nearby';
import { useWatchSync } from './lib/watch';
import { useAutoBackup } from './lib/autoBackup';
import { useLiveSession } from './lib/live';
import { useGoals } from './components/GoalsCard';
import { useHealthSync } from './lib/health';
import { Walkthrough } from './components/Walkthrough';

// Each screen is its own chunk, so the first launch only downloads what it shows.
const Dashboard = lazy(() => import('./screens/Dashboard').then((m) => ({ default: m.Dashboard })));
const LogClimb = lazy(() => import('./screens/LogClimb').then((m) => ({ default: m.LogClimb })));
const SessionSummary = lazy(() => import('./screens/SessionSummary').then((m) => ({ default: m.SessionSummary })));
const Sessions = lazy(() => import('./screens/Sessions').then((m) => ({ default: m.Sessions })));
const Progress = lazy(() => import('./screens/Progress').then((m) => ({ default: m.Progress })));
const Gyms = lazy(() => import('./screens/Gyms').then((m) => ({ default: m.Gyms })));
const GymDetail = lazy(() => import('./screens/GymDetail').then((m) => ({ default: m.GymDetail })));
const GymStats = lazy(() => import('./screens/GymStats').then((m) => ({ default: m.GymStats })));
const Compare = lazy(() => import('./screens/Compare').then((m) => ({ default: m.Compare })));
const Projects = lazy(() => import('./screens/Projects').then((m) => ({ default: m.Projects })));
const Training = lazy(() => import('./screens/Training').then((m) => ({ default: m.Training })));
const Strength = lazy(() => import('./screens/Strength').then((m) => ({ default: m.Strength })));
const Profile = lazy(() => import('./screens/Profile').then((m) => ({ default: m.Profile })));
const Report = lazy(() => import('./screens/Report').then((m) => ({ default: m.Report })));
const Pro = lazy(() => import('./screens/Pro').then((m) => ({ default: m.Pro })));
const Crew = lazy(() => import('./screens/Crew').then((m) => ({ default: m.Crew })));
const CrewAdd = lazy(() => import('./screens/CrewAdd').then((m) => ({ default: m.CrewAdd })));
const CrewFriend = lazy(() => import('./screens/CrewFriend').then((m) => ({ default: m.CrewFriend })));
const Backup = lazy(() => import('./screens/Backup').then((m) => ({ default: m.Backup })));
const Import = lazy(() => import('./screens/Import').then((m) => ({ default: m.Import })));
const CrewSettings = lazy(() => import('./screens/CrewSettings').then((m) => ({ default: m.CrewSettings })));
const PartnerFind = lazy(() => import('./screens/PartnerFind').then((m) => ({ default: m.PartnerFind })));
const PartnerMe = lazy(() => import('./screens/PartnerMe').then((m) => ({ default: m.PartnerMe })));
const PartnerDetail = lazy(() => import('./screens/PartnerDetail').then((m) => ({ default: m.PartnerDetail })));
const PartnerSessions = lazy(() => import('./screens/PartnerSessions').then((m) => ({ default: m.PartnerSessions })));

function Loading() {
  return <div role="status" aria-label="Loading" className="flex min-h-[50dvh] items-center justify-center"><span className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-route" aria-hidden="true" /></div>;
}

/** Sits inside the Suspense boundary, so it mounts only once the first screen has loaded. */
function Ready() {
  useEffect(() => { hideLaunch(); }, []);
  return null;
}

/** Keeps Pro in step with App Store / Google Play purchases (store builds only). */
function ProSync() {
  useProSync();
  return null;
}

/** Saves climbs logged on the watch (Apple Watch or Wear OS) and keeps the watch up to date. */
function WatchSync() {
  useWatchSync();
  return null;
}

/** Copies of the log on this device (and in iCloud Drive when turned on). */
function AutoBackup() {
  useAutoBackup();
  return null;
}

/** Lock Screen session, widget, Siri and Apple Health (iPhone), and goals. */
function Iphone() {
  useLiveSession();
  useHealthSync();
  useGoals();
  return null;
}

function Screens() {
  const { path, query } = useRoute();
  const [a, b] = path;
  let section = 'home';
  let el = <Dashboard />;
  if (a === 'log') { section = 'log'; el = <LogClimb editId={b === 'edit' ? path[2] : undefined} addTo={b === 'add' ? path[2] : undefined} key={path.join('/')} />; }
  else if (a === 'session' && b) { section = 'home'; el = <SessionSummary id={b} key={b} />; }
  else if (a === 'sessions') { section = 'home'; el = <Sessions />; }
  else if (a === 'progress') { section = 'progress'; el = <Progress />; }
  else if (a === 'report') { section = 'progress'; el = <Report m={query.get('m')} y={query.get('y')} />; }
  else if (a === 'gyms' && b === 'stats') { section = 'gyms'; el = <GymStats />; }
  else if (a === 'gyms' && b) { section = 'gyms'; el = <GymDetail id={b} key={b} />; }
  else if (a === 'gyms') { section = 'gyms'; el = <Gyms />; }
  else if (a === 'compare') { section = 'gyms'; el = <Compare a={query.get('a')} b={query.get('b')} />; }
  else if (a === 'projects') { section = 'projects'; el = <Projects focus={query.get('id')} />; }
  else if (a === 'training' && b === 'strength') { section = 'training'; el = <Strength />; }
  else if (a === 'training') { section = 'training'; el = <Training />; }
  else if (a === 'backup') { section = 'profile'; el = <Backup />; }
  else if (a === 'import') { section = 'profile'; el = <Import />; }
  else if (a === 'profile') { section = 'profile'; el = <Profile />; }
  else if (a === 'pro' && !ALL_FREE) { section = 'profile'; el = <Pro />; }
  else if (a === 'crew' && CREW_ON) {
    section = 'crew';
    if (b === 'add') el = <CrewAdd prefill={query.get('u')} />;
    else if (b === 'u' && path[2]) el = <CrewFriend id={path[2]} key={path[2]} />;
    else if (b === 'settings') el = <CrewSettings />;
    else if (PARTNERS_ON && b === 'find') el = <PartnerFind />;
    else if (PARTNERS_ON && b === 'me') el = <PartnerMe />;
    else if (PARTNERS_ON && b === 'p' && path[2]) el = <PartnerDetail id={path[2]} key={path[2]} />;
    else if (PARTNERS_ON && b === 'sessions') el = <PartnerSessions />;
    else el = <Crew />;
  }
  return <Layout section={section}><ProSync /><WatchSync /><AutoBackup /><Iphone /><Suspense fallback={<Loading />}><Ready />{el}</Suspense></Layout>;
}

export function App() {
  return (
    <StoreProvider>
      <ToastProvider>
        <UpsellProvider>
          <CrewProvider>
            <NearbyProvider>
              <Screens />
              <Walkthrough />
            </NearbyProvider>
          </CrewProvider>
        </UpsellProvider>
      </ToastProvider>
    </StoreProvider>
  );
}
