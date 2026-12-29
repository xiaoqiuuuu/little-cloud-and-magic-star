import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';


const appSource = await readFile(new URL('../../App.jsx', import.meta.url), 'utf8');
const layoutSource = await readFile(
  new URL('../../components/AdminLayout.jsx', import.meta.url),
  'utf8',
);
const accessSource = await readFile(
  new URL('../../utils/adminAccess.js', import.meta.url),
  'utf8',
);


test('the loading planner is a lazy admin route available to every logged-in backend account', () => {
  assert.match(
    appSource,
    /lazy\(\(\) => import\('\.\/features\/containerLoading\/ContainerLoadingPage'\)\)/,
  );
  assert.match(
    appSource,
    /<Route path="container-loading" element=\{\s*<Suspense[\s\S]*?<ContainerLoadingPage \/>[\s\S]*?<\/Suspense>\s*\} \/>/,
  );
  assert.doesNotMatch(
    appSource,
    /path="container-loading"[\s\S]{0,300}?RequirePermission/,
  );
  assert.match(layoutSource, /<Link to="\/admin\/container-loading">装柜规划<\/Link>/);
  assert.match(layoutSource, /'\/admin\/container-loading': '装柜规划'/);
  assert.doesNotMatch(layoutSource, /CONTAINER_LOADING_USE/);
  assert.doesNotMatch(accessSource, /CONTAINER_LOADING_USE/);
});
