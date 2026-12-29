import { usePageTitle } from '../lib/usePageTitle';
import { Notice } from '../ui/Notice';

const NotFound = () => {
  usePageTitle('Page not found');
  return (
    <div class="page">
      <h1 class="sr">Page not found</h1>
      <Notice title="This page isn’t in the programme" action={<a class="button primary" href="/">Go to Home</a>}>
        The link may be old or mistyped.
      </Notice>
    </div>
  );
};

export default NotFound;
