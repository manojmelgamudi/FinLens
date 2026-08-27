import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
// Resolve xcode from Capacitor's dependencies if it exists there, else standard
let xcode;
try {
  xcode = require('xcode');
} catch (e) {
  try {
    xcode = require('@capacitor/cli/node_modules/xcode');
  } catch (e2) {
    console.error("Could not find xcode module. Please run 'npm install -D xcode'");
    process.exit(1);
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const projectPath = path.resolve(__dirname, '../ios/App/App.xcodeproj/project.pbxproj');
const myProj = xcode.project(projectPath);

myProj.parseSync();

const appFilesToAdd = [
  'App/NativeHandoffPlugin.m',
  'App/NativeHandoffPlugin.swift',
  'App/FinLensIntents.swift',
  'App/FinLensShortcuts.swift',
  'App/WidgetBridgePlugin.m',
  'App/WidgetBridgePlugin.swift'
];

const widgetFilesToAdd = [
  'FinLensWidgets/FinLensWidgets.swift',
  'FinLensWidgetProvider.swift',
  'FinLensWidgetViews.swift',
  'FinLensWidgetData.swift'
];

let modified = false;

// 1. Add files to main App target
const mainTarget = myProj.getFirstTarget().uuid;
const groups = myProj.hash.project.objects.PBXGroup;
let appGroupKey;
for (const key in groups) {
  if (groups[key].name === 'App' || groups[key].path === 'App') {
    const children = groups[key].children;
    if (children && children.find(c => c.comment === 'AppDelegate.swift')) {
      appGroupKey = key;
      break;
    }
  }
}

appFilesToAdd.forEach(file => {
  if (!myProj.hasFile(file)) {
    console.log(`Adding ${file} to App project...`);
    const added = myProj.addSourceFile(file, { target: mainTarget }, appGroupKey);
    modified = true;
  }
});

// 2. Add files to FinLensWidgets target (if it exists)
let widgetTargetUuid;
const nativeTargets = myProj.hash.project.objects.PBXNativeTarget;
for (const key in nativeTargets) {
  if (nativeTargets[key].name && nativeTargets[key].name.replace(/"/g, '') === 'FinLensWidgets') {
    widgetTargetUuid = key;
    break;
  }
}

if (widgetTargetUuid) {
  let widgetGroupKey;
  for (const key in groups) {
    if (groups[key].name === 'FinLensWidgets' || groups[key].path === 'FinLensWidgets') {
      widgetGroupKey = key;
      break;
    }
  }
  
  widgetFilesToAdd.forEach(file => {
    // Check if it exists in the tree to avoid duplicates
    let exists = false;
    for (const key in myProj.hash.project.objects.PBXBuildFile) {
       const buildFile = myProj.hash.project.objects.PBXBuildFile[key];
       if (buildFile && buildFile.fileRef_comment && buildFile.fileRef_comment === path.basename(file)) {
           exists = true;
       }
    }
    
    if (!exists) {
      console.log(`Adding ${file} to FinLensWidgets target...`);
      const added = myProj.addSourceFile('FinLensWidgets/' + path.basename(file), { target: widgetTargetUuid }, widgetGroupKey);
      modified = true;
    }
  });
} else {
  console.log("⚠️ Target 'FinLensWidgets' not found in pbxproj. Please create the Widget Extension in Xcode manually, then run this script again.");
}

if (modified) {
  fs.writeFileSync(projectPath, myProj.writeSync());
  console.log('Successfully updated project.pbxproj');
} else {
  console.log('No modifications needed.');
}
