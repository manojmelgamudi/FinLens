const xcode = require('xcode');
const fs = require('fs');

const projectPath = 'ios/App/App.xcodeproj/project.pbxproj';
const myProj = xcode.project(projectPath);

myProj.parse(function (err) {
    if (err) {
        console.error('Error parsing project:', err);
        process.exit(1);
    }
    
    // Add App.entitlements
    myProj.addResourceFile('App/App.entitlements', { target: myProj.getFirstTarget().uuid });
    
    // Add FinLensWidgetsExtension.entitlements
    // Find the widget extension target
    const targets = myProj.pbxNativeTargetSection();
    let widgetTargetUuid = null;
    for (const key in targets) {
        if (targets[key] && targets[key].name === 'FinLensWidgetsExtension') {
            widgetTargetUuid = key;
            break;
        }
    }
    
    if (widgetTargetUuid) {
        myProj.addResourceFile('FinLensWidgets/FinLensWidgetsExtension.entitlements', { target: widgetTargetUuid });
    }

    fs.writeFileSync(projectPath, myProj.writeSync());
    console.log('Successfully updated project.pbxproj');
});
