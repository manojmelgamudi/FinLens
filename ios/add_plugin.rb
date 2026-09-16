require 'xcodeproj'

project_path = 'App/App.xcodeproj'
project = Xcodeproj::Project.open(project_path)

# Find the App target
target = project.targets.find { |t| t.name == 'App' }

# Find the Plugin group
plugin_group = project.main_group.find_subpath(File.join('App', 'Plugin'), true)

# Files to add
swift_file = 'App/Plugin/FinLensNotificationSchedulerPlugin.swift'
m_file = 'App/Plugin/FinLensNotificationSchedulerPlugin.m'

# Add file references
swift_ref = plugin_group.new_reference(File.basename(swift_file))
m_ref = plugin_group.new_reference(File.basename(m_file))

# Add to target compile sources phase
target.source_build_phase.add_file_reference(swift_ref)
target.source_build_phase.add_file_reference(m_ref)

project.save
puts "Successfully added FinLensNotificationSchedulerPlugin to project.pbxproj"
