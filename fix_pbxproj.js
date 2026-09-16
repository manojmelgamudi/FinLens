import xcode from 'xcode';
import fs from 'fs';

const projectPath = 'ios/App/App.xcodeproj/project.pbxproj';
const myProj = xcode.project(projectPath);

myProj.parse(function (err) {
    if (err) {
        console.error('Error parsing project:', err);
        process.exit(1);
    }
    
    // Create a new PBXGroup or use an existing one to avoid the null path error
    const groups = myProj.hash.project.objects.PBXGroup;
    let customGroupKey = null;
    
    for (const key in groups) {
        if (groups[key] && groups[key].name === 'App') {
            customGroupKey = key;
            break;
        }
    }

    if (customGroupKey) {
        myProj.addFile('App.entitlements', customGroupKey);
    }

    // Now manually add the entitlements to PBXFileReference if addFile didn't do it perfectly
    // Actually, xcode library has addFile which adds it to PBXFileReference.
    // Let's just do a manual string injection for PBXFileReference to be extremely safe without relying on xcode's buggy group logic.
});
