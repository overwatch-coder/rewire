Pod::Spec.new do |s|
  s.name           = 'LauncherDisguise'
  s.version        = '1.0.0'
  s.summary        = 'Launcher disguise icons for Rewire'
  s.description    = 'Provides platform-specific launcher disguise behavior for Rewire.'
  s.license        = { :type => 'MIT' }
  s.author         = 'Rewire'
  s.homepage       = 'https://overwatchinc.me'
  s.source         = { :path => '.' }
  s.platforms      = { :ios => '16.4' }
  s.static_framework = true
  s.source_files   = 'ios/**/*.{h,m,mm,swift}'
  s.dependency 'ExpoModulesCore'
  s.swift_version = '5.9'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
