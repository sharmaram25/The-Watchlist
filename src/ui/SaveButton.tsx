import type { Title } from '../data/types';
import { toggleSaved, useItem } from '../lib/library';
import { Icon } from './Icon';

export const SaveButton = ({ title }: { title: Title }) => {
  const saved = !!useItem(title.ref);
  return (
    <button type="button" class="button" aria-pressed={saved} onClick={() => toggleSaved(title)}>
      <Icon name="bookmark" filled={saved} /> {saved ? 'Saved' : 'Save'}
    </button>
  );
};
