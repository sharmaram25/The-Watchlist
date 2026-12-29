import { usePages } from '../data/query';
import { LISTS } from '../data/tmdb';
import type { PageProps } from '../lib/router';
import { usePageTitle } from '../lib/usePageTitle';
import { FeedGrid } from '../ui/Grid';
import { Notice } from '../ui/Notice';
import NotFound from './NotFound';

const List = ({ slug }: { slug: string }) => {
  const { title, query } = LISTS[slug];
  usePageTitle(title);
  return (
    <div class="page">
      <h1>{title}</h1>
      <FeedGrid feed={usePages(query())} empty={<Notice title="Nothing here right now">Check back tomorrow.</Notice>} />
    </div>
  );
};

const Browse = ({ params }: PageProps) => (LISTS[params[0]] ? <List slug={params[0]} /> : <NotFound />);

export default Browse;
