Pod::Spec.new do |s|
  s.name           = 'OnDeviceAI'
  s.version        = '1.0.0'
  s.summary        = 'On-device AI for Rewire'
  s.description    = 'Runs Apple’s on-device language model and looks after downloaded models.'
  s.license        = { :type => 'MIT' }
  s.author         = 'Rewire'
  s.homepage       = 'https://overwatchinc.me'
  s.source         = { :path => '.' }
  s.platforms      = { :ios => '16.4' }
  s.static_framework = true
  s.source_files   = 'ios/**/*.{h,m,mm,swift}'
  s.dependency 'ExpoModulesCore'
  s.weak_frameworks = 'FoundationModels'
  s.swift_version = '5.9'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
end
