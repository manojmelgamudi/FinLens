import re

pbxproj_path = "App/App.xcodeproj/project.pbxproj"
with open(pbxproj_path, "r") as f:
    content = f.read()

# Define new IDs
build_id_swift = "9B8A7C6D00000001"
build_id_m = "9B8A7C6D00000002"
file_id_swift = "9B8A7C6D00000003"
file_id_m = "9B8A7C6D00000004"

# 1. PBXBuildFile section
build_files = f"""
		{build_id_swift} /* FinLensNotificationSchedulerPlugin.swift in Sources */ = {{isa = PBXBuildFile; fileRef = {file_id_swift} /* FinLensNotificationSchedulerPlugin.swift */; }};
		{build_id_m} /* FinLensNotificationSchedulerPlugin.m in Sources */ = {{isa = PBXBuildFile; fileRef = {file_id_m} /* FinLensNotificationSchedulerPlugin.m */; }};
"""
content = re.sub(r'(/\* End PBXBuildFile section \*/)', lambda m: build_files.strip('\n') + '\n/* End PBXBuildFile section */', content)

# 2. PBXFileReference section
file_refs = f"""
		{file_id_swift} /* FinLensNotificationSchedulerPlugin.swift */ = {{isa = PBXFileReference; lastKnownFileType = sourcecode.swift; name = FinLensNotificationSchedulerPlugin.swift; path = App/Plugin/FinLensNotificationSchedulerPlugin.swift; sourceTree = "<group>"; }};
		{file_id_m} /* FinLensNotificationSchedulerPlugin.m */ = {{isa = PBXFileReference; lastKnownFileType = sourcecode.c.objc; name = FinLensNotificationSchedulerPlugin.m; path = App/Plugin/FinLensNotificationSchedulerPlugin.m; sourceTree = "<group>"; }};
"""
content = re.sub(r'(/\* End PBXFileReference section \*/)', lambda m: file_refs.strip('\n') + '\n/* End PBXFileReference section */', content)

# 3. Main group (504EC2FB1FED79650016851F)
# Find the children array of 504EC2FB1FED79650016851F
group_pattern = r'(504EC2FB1FED79650016851F = \{\s*isa = PBXGroup;\s*children = \(\n)'
group_inject = f"\t\t\t\t{file_id_swift} /* FinLensNotificationSchedulerPlugin.swift */,\n\t\t\t\t{file_id_m} /* FinLensNotificationSchedulerPlugin.m */,\n"
content = re.sub(group_pattern, r'\g<1>' + group_inject, content)

# 4. PBXSourcesBuildPhase
sources_pattern = r'(isa = PBXSourcesBuildPhase;\s*buildActionMask = [0-9A-F]+;\s*files = \(\n)'
sources_inject = f"\t\t\t\t{build_id_swift} /* FinLensNotificationSchedulerPlugin.swift in Sources */,\n\t\t\t\t{build_id_m} /* FinLensNotificationSchedulerPlugin.m in Sources */,\n"
content = re.sub(sources_pattern, r'\g<1>' + sources_inject, content)

with open(pbxproj_path, "w") as f:
    f.write(content)

print("Successfully injected FinLensNotificationSchedulerPlugin into project.pbxproj")
