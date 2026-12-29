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
const backendRbacSource = await readFile(
  new URL('../../../../backend/database/rbac.py', import.meta.url),
  'utf8',
);


test('the loading planner is a lazy admin route protected by its own permission', () => {
  assert.match(
    appSource,
    /lazy\(\(\) => import\('\.\/features\/containerLoading\/ContainerLoadingPage'\)\)/,
  );
  assert.match(
    appSource,
    /path="container-loading"[\s\S]*?PERMISSIONS\.CONTAINER_LOADING_USE/,
  );
  assert.match(layoutSource, /<Link to="\/admin\/container-loading">装柜规划<\/Link>/);
  assert.match(layoutSource, /'\/admin\/container-loading': '装柜规划'/);
});


test('the planner permission is shared by the frontend and backend RBAC', () => {
  assert.match(accessSource, /CONTAINER_LOADING_USE: 'container_loading\.use'/);
  assert.match(accessSource, /PERMISSIONS\.CONTAINER_LOADING_USE,/);
  assert.match(backendRbacSource, /CONTAINER_LOADING_USE = "container_loading\.use"/);
  assert.match(backendRbacSource, /CONTAINER_LOADING_USE,\s*"装柜规划"/);
});
