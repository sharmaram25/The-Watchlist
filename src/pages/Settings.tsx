import { useState } from 'preact/hooks';
import { clearEntries } from '../data/db';
import { useData } from '../data/query';
import { regionsQuery } from '../data/tmdb';
import { today, plural } from '../lib/format';
import { library, replaceLibrary, type Library } from '../lib/library';
import { installer } from '../lib/pwa';
import { settings, updateSettings, regionName } from '../lib/settings';
import { useStore } from '../lib/store';
import { toast } from '../lib/toast';
import { usePageTitle } from '../lib/usePageTitle';
import { Icon } from '../ui/Icon';
import { Segments } from '../ui/Segments';
import { ServicePicker } from '../ui/Services';

const exportList = () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ app: 'the-watchlist', library: library.get() })], { type: 'application/json' }));
  Object.assign(document.createElement('a'), { href: url, download: `watchlist-${today()}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const importList = async (file?: File) => {
  if (!file) return;
  try {
    const backup = JSON.parse(await file.text()) as { app?: string; library?: Library };
    const entries = Object.entries(backup.library ?? {}).filter(([ref, item]) => /^(movie|tv)\/\d+$/.test(ref) && item?.title?.ref === ref && typeof item.title.name === 'string');
    if (backup.app !== 'the-watchlist' || !entries.length) throw new Error();
    // What's on this device wins over the backup.
    replaceLibrary({ ...Object.fromEntries(entries), ...library.get() });
    toast({ text: `Restored ${plural(entries.length, 'title')}` });
  } catch {
    toast({ text: 'That file isn’t a Watchlist backup.' });
  }
};

const Install = () => {
  const { prompt, installed, ios } = useStore(installer);
  if (installed) return null;
  if (!prompt && !ios) return null;
  return (
    <section class="panel">
      <h2>Install the app</h2>
      <p>{ios ? 'In Safari, tap Share, then “Add to Home Screen”.' : 'Opens full screen from your home screen, and works offline.'}</p>
      {prompt && (
        <button type="button" class="button primary" onClick={() => void prompt()}>
          <Icon name="download" /> Install
        </button>
      )}
    </section>
  );
};

const Settings = () => {
  usePageTitle('Settings');
  const { region, effects } = useStore(settings);
  const { data: regions } = useData(regionsQuery());
  const [saved] = useState(Object.keys(library.get()).length);

  return (
    <div class="page settings">
      <h1>Settings</h1>
      <Install />
      <section class="panel">
        <h2>Your services</h2>
        <p>Titles included with these are highlighted, and Home gets a row just for them.</p>
        <label>
          Country
          <select value={region} onChange={(e) => updateSettings({ region: e.currentTarget.value })}>
            {(regions ?? [{ code: region, name: regionName(region) }]).map((r) => (
              <option key={r.code} value={r.code}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <ServicePicker />
      </section>
      <section class="panel">
        <h2>Visual effects</h2>
        <p>Automatic turns off parallax and page transitions on devices that would struggle with them.</p>
        <Segments label="Visual effects" options={{ auto: 'Automatic', full: 'Full', lite: 'Light' }} value={effects} onChange={(value) => updateSettings({ effects: value })} />
      </section>
      <section class="panel">
        <h2>Your data</h2>
        <p>Your list lives on this device only. Keep a backup, or use one to move to another device.</p>
        <div class="actions">
          <button type="button" class="button" disabled={!saved} onClick={exportList}>
            <Icon name="download" /> Back up
          </button>
          <label class="button">
            <Icon name="upload" /> Restore
            <input
              type="file"
              accept="application/json"
              class="sr"
              onChange={(e) => {
                void importList(e.currentTarget.files?.[0]);
                e.currentTarget.value = '';
              }}
            />
          </label>
          <button type="button" class="button plain" onClick={() => void clearEntries().then(() => toast({ text: 'Saved pages cleared. Your list is untouched.' }))}>
            Clear saved pages
          </button>
        </div>
      </section>
      <p class="hint">
        <a href="/about">About the creator</a>
      </p>
    </div>
  );
};

export default Settings;
