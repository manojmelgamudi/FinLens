import sys

pbx_path = "ios/App/App.xcodeproj/project.pbxproj"
with open(pbx_path, "r") as f:
    content = f.read()

# Add to PBXFileReference
if "/* App.entitlements */ = {isa = PBXFileReference" not in content:
    file_ref_insertion = """		999999999999999999999991 /* App.entitlements */ = {isa = PBXFileReference; lastKnownFileType = text.plist.entitlements; path = App.entitlements; sourceTree = "<group>"; };
		999999999999999999999992 /* FinLensWidgetsExtension.entitlements */ = {isa = PBXFileReference; lastKnownFileType = text.plist.entitlements; path = FinLensWidgetsExtension.entitlements; sourceTree = "<group>"; };
"""
    content = content.replace("/* End PBXFileReference section */", file_ref_insertion + "/* End PBXFileReference section */")

    app_children_target = """		504EC3061FED79650016851F /* App */ = {
			isa = PBXGroup;
			children = ("""
    app_children_insert = """
				999999999999999999999991 /* App.entitlements */,"""
    content = content.replace(app_children_target, app_children_target + app_children_insert)

    widget_children_target = """		1928B85A30505C5200F3E7D0 /* FinLensWidgets */ = {
			isa = PBXGroup;
			children = ("""
    widget_children_insert = """
				999999999999999999999992 /* FinLensWidgetsExtension.entitlements */,"""
    content = content.replace(widget_children_target, widget_children_target + widget_children_insert)

    with open(pbx_path, "w") as f:
        f.write(content)
    print("Injected PBXFileReferences successfully")
else:
    print("Already injected")
