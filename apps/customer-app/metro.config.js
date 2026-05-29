const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// Watch monorepo root so Metro sees workspace packages
config.watchFolders = [workspaceRoot];

// npm workspaces hoists everything to the root node_modules —
// one copy of every package, no duplicate native-view registrations.
config.resolver.nodeModulesPaths = [
  path.resolve(workspaceRoot, 'node_modules'),
];

module.exports = config;
