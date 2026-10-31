import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Path, Circle, Rect, Line, G } from 'react-native-svg';
import { Palette } from '@/constants/Theme';

interface RewireMarkProps {
  size?: number;
  variant?: 'default' | 'inverted';
}

/**
 * Custom geometric "Rewire" neural-pathway emblem in Royal Violet (#7C5CFC)
 */
export function RewireMark({ size = 36, variant = 'default' }: RewireMarkProps) {
  const bg = variant === 'inverted' ? '#FFFFFF' : Palette.primaryPurple;
  const primaryStroke = variant === 'inverted' ? Palette.primaryPurple : '#FFFFFF';
  const secondaryStroke =
    variant === 'inverted' ? '#111827' : 'rgba(255, 255, 255, 0.82)';

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.32),
          backgroundColor: bg,
          borderColor:
            variant === 'inverted'
              ? 'rgba(124, 92, 252, 0.25)'
              : 'rgba(124, 92, 252, 0.45)',
        },
      ]}
    >
      <Svg
        width={size * 0.62}
        height={size * 0.62}
        viewBox="0 0 24 24"
        fill="none"
      >
        <Path
          d="M4 15C4 9.5 8.5 5 14 5H19"
          stroke={primaryStroke}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        <Path
          d="M20 9C20 14.5 15.5 19 10 19H5"
          stroke={secondaryStroke}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        <Circle cx="19" cy="5" r="2.3" fill={primaryStroke} />
        <Circle cx="5" cy="19" r="2.3" fill={secondaryStroke} />
        <Circle cx="12" cy="12" r="2.1" fill="#F59E0B" />
      </Svg>
    </View>
  );
}

/**
 * Editorial Layered Artwork for Rewire Onboarding (Cartwise-inspired high craft):
 * - Deep Obsidian Ambient Glow
 * - Character in Royal Violet (#7C5CFC) with golden phone & celebratory posture
 * - Floating crisp white enamel cards (#FFFFFF) showing real habit & vault metrics
 * - Warm terracotta/amber blocks (#F59E0B / #D9823B) and mint check seals (#22C55E)
 */
export function OnboardingArtwork({ slideIndex }: { slideIndex: number }) {
  if (slideIndex === 0) {
    // Slide 1: Breaking the Loop & Reclaiming Focus
    return (
      <Svg width={310} height={300} viewBox="0 0 310 300" fill="none">
        {/* Soft violet backdrop halo */}
        <Circle cx="150" cy="155" r="118" fill="rgba(124, 92, 252, 0.08)" />
        <Circle
          cx="150"
          cy="155"
          r="92"
          stroke="rgba(124, 92, 252, 0.18)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />

        {/* Floating White Enamel Habit Card (Top Right) */}
        <G>
          <Rect
            x="166"
            y="26"
            width="126"
            height="126"
            rx="16"
            fill="#FFFFFF"
          />
          {/* Card Header Row with Green Check Badge */}
          <Circle cx="186" cy="48" r="9" fill="#DCFCE7" />
          <Circle cx="186" cy="48" r="6" fill="#22C55E" />
          <Path
            d="M183.5 48L185.5 50L189 46.5"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Rect x="202" y="44" width="48" height="5" rx="2.5" fill="#111827" />
          <Rect x="202" y="52" width="32" height="4" rx="2" fill="#9CA3AF" />
          <Rect x="258" y="43" width="22" height="9" rx="4.5" fill="#DCFCE7" />

          {/* Row 2: 28 Clean Days Streak */}
          <Rect x="178" y="66" width="102" height="28" rx="8" fill="#F4F3FA" />
          <Circle cx="190" cy="80" r="6" fill="#7C5CFC" />
          <Rect x="202" y="75" width="46" height="4.5" rx="2.2" fill="#111827" />
          <Rect x="202" y="83" width="28" height="3.5" rx="1.7" fill="#6B7280" />
          <Rect x="256" y="75" width="16" height="10" rx="5" fill="#EDE9FE" />

          {/* Row 3: 10:30 PM Bed Curfew Active */}
          <Rect x="178" y="98" width="102" height="24" rx="8" fill="#F4F3FA" />
          <Circle cx="190" cy="110" r="5.5" fill="#F59E0B" />
          <Rect x="202" y="106" width="42" height="4" rx="2" fill="#111827" />
          <Rect x="202" y="113" width="26" height="3" rx="1.5" fill="#9CA3AF" />
        </G>

        {/* Character Figure in Royal Violet Celebrating Digital Freedom */}
        <G>
          {/* Shadow beneath character */}
          <Path
            d="M58 274C78 266 142 266 162 274"
            stroke="rgba(0, 0, 0, 0.4)"
            strokeWidth="6"
            strokeLinecap="round"
          />

          {/* Legs / Dark Trousers */}
          <Path
            d="M86 210L80 270H100L107 220L116 270H136L128 210H86Z"
            fill="#1D1E2C"
          />

          {/* Raised Left Arm Celebrating */}
          <Path
            d="M78 136C56 120 50 94 52 68"
            stroke="#7C5CFC"
            strokeWidth="19"
            strokeLinecap="round"
          />
          <Circle cx="52" cy="60" r="9" fill="#F4A27E" />

          {/* Torso in Royal Violet (#7C5CFC) */}
          <Path
            d="M74 126C74 115 82 108 94 108H122C134 108 142 116 144 128L148 210H72L74 126Z"
            fill="#7C5CFC"
          />
          <Path d="M98 108L108 122L118 108" fill="#161622" />

          {/* Head & Neck */}
          <Rect x="101" y="92" width="14" height="18" rx="6" fill="#F4A27E" />
          <Circle cx="108" cy="80" r="18" fill="#F4A27E" />
          {/* Stylized Modern Hair */}
          <Path
            d="M90 78C90 63 100 56 113 58C124 59 129 67 126 76C121 72 112 71 103 73C96 74 92 78 90 78Z"
            fill="#14141D"
          />
          {/* Gentle Smile */}
          <Path
            d="M105 84C107 87 112 87 114 84"
            stroke="#14141D"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Right Arm Holding Golden Focus Device */}
          <Path
            d="M136 134L158 160L174 146"
            stroke="#6946F5"
            strokeWidth="17"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <G transform="rotate(12 178 138)">
            <Rect
              x="166"
              y="120"
              width="26"
              height="38"
              rx="6"
              fill="#FBBF24"
              stroke="#14141D"
              strokeWidth="2"
            />
            <Line
              x1="172"
              y1="130"
              x2="186"
              y2="130"
              stroke="#14141D"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <Line
              x1="172"
              y1="137"
              x2="182"
              y2="137"
              stroke="#14141D"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </G>
        </G>

        {/* Warm Terracotta & Amber Milestone Pods (Bottom Right) */}
        <G>
          <G transform="rotate(-10 226 186)">
            <Rect x="208" y="166" width="38" height="36" rx="7" fill="#E59852" />
            <Circle cx="227" cy="184" r="5" fill="#FFFFFF" />
          </G>
          <Rect x="184" y="212" width="46" height="38" rx="7" fill="#D9823B" />
          <Rect x="226" y="204" width="48" height="46" rx="7" fill="#E89D58" />

          {/* Foundation Base Box */}
          <Path
            d="M168 244H286L276 278H178L168 244Z"
            fill="#8D3B28"
          />
          <Rect x="162" y="238" width="132" height="10" rx="5" fill="#A94A33" />
          <Rect x="190" y="256" width="24" height="6" rx="3" fill="#5E2215" />
          <Rect x="242" y="256" width="24" height="6" rx="3" fill="#5E2215" />
        </G>
      </Svg>
    );
  }

  if (slideIndex === 1) {
    // Slide 2: Urge Surfing & 4-7-8 Harmonic Breathing Reset
    return (
      <Svg width={310} height={300} viewBox="0 0 310 300" fill="none">
        {/* Soft violet backdrop glow */}
        <Circle cx="155" cy="150" r="116" fill="rgba(124, 92, 252, 0.08)" />
        <Circle
          cx="155"
          cy="150"
          r="86"
          stroke="rgba(124, 92, 252, 0.24)"
          strokeWidth="1.5"
          strokeDasharray="6 6"
        />

        {/* Floating White Grounding Protocol Card (Top Left) */}
        <G>
          <Rect x="22" y="32" width="134" height="74" rx="16" fill="#FFFFFF" />
          <Circle cx="44" cy="56" r="11" fill="#DCFCE7" />
          <Circle cx="44" cy="56" r="7" fill="#22C55E" />
          <Path
            d="M41.5 56L43.5 58L47 54.5"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Rect x="62" y="48" width="68" height="5" rx="2.5" fill="#111827" />
          <Rect x="62" y="58" width="46" height="4" rx="2" fill="#6B7280" />
          <Rect x="36" y="78" width="104" height="16" rx="6" fill="#F4F3FA" />
          <Circle cx="46" cy="86" r="3.5" fill="#7C5CFC" />
          <Rect x="56" y="84" width="64" height="4" rx="2" fill="#7C5CFC" />
        </G>

        {/* Central Breathing Ring & Wave */}
        <G>
          <Circle cx="155" cy="155" r="56" fill="#7C5CFC" />
          <Circle
            cx="155"
            cy="155"
            r="42"
            fill="#6946F5"
            stroke="rgba(255, 255, 255, 0.3)"
            strokeWidth="2"
          />
          <Path
            d="M122 155C134 135 146 135 155 155C164 175 176 175 188 155"
            stroke="#FFFFFF"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <Circle cx="155" cy="155" r="6" fill="#FBBF24" />
        </G>

        {/* Floating White Urge Passed Confirmation Card (Bottom Right) */}
        <G>
          <Rect x="156" y="196" width="132" height="74" rx="16" fill="#FFFFFF" />
          <Circle cx="178" cy="220" r="11" fill="#FEF3C7" />
          <Circle cx="178" cy="220" r="6" fill="#F59E0B" />
          <Rect x="196" y="214" width="68" height="5" rx="2.5" fill="#111827" />
          <Rect x="196" y="224" width="48" height="4" rx="2" fill="#9CA3AF" />
          <Rect x="170" y="242" width="104" height="16" rx="6" fill="#DCFCE7" />
          <Circle cx="180" cy="250" r="3.5" fill="#22C55E" />
          <Rect x="190" y="248" width="64" height="4" rx="2" fill="#22C55E" />
        </G>

        {/* Grounded Peaceful Sitting Figure (Left) */}
        <G>
          {/* Torso */}
          <Path
            d="M72 176C72 166 80 160 92 160H112C124 160 132 167 134 178L138 244H66L72 176Z"
            fill="#7C5CFC"
          />
          {/* Crossed Legs in Lotus / Grounding Pose */}
          <Path
            d="M56 244C56 230 76 226 94 232L102 248C108 248 116 232 136 232C154 232 154 246 142 254H68C58 254 56 248 56 244Z"
            fill="#1D1E2C"
          />
          {/* Head & Peaceful Expression */}
          <Rect x="97" y="146" width="10" height="16" rx="5" fill="#F4A27E" />
          <Circle cx="102" cy="136" r="15" fill="#F4A27E" />
          <Path
            d="M87 135C87 122 96 116 107 118C116 119 120 126 118 133C114 130 106 129 98 131C92 132 89 135 87 135Z"
            fill="#14141D"
          />
          <Line
            x1="98"
            y1="140"
            x2="106"
            y2="140"
            stroke="#14141D"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </G>
      </Svg>
    );
  }

  // Slide 3: On-Device Hardware Vault & Biometric Privacy (Face ID + Scalloped Mint Seal)
  return (
    <Svg width={310} height={300} viewBox="0 0 310 300" fill="none">
      {/* Soft violet backdrop halo */}
      <Circle cx="155" cy="150" r="118" fill="rgba(124, 92, 252, 0.08)" />

      {/* Main Crisp White Vault Card (Cartwise Confirmation Style) */}
      <G>
        <Rect x="44" y="38" width="222" height="226" rx="24" fill="#FFFFFF" />

        {/* Scalloped 12-Lobe Mint Green Verification Seal */}
        <Circle cx="155" cy="94" r="30" fill="#DCFCE7" />
        <Circle cx="155" cy="94" r="22" fill="#22C55E" />
        <Path
          d="M147 94L152.5 99.5L163.5 88.5"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Bold Title & Subtitle Mockup Lines */}
        <Rect x="82" y="136" width="146" height="8" rx="4" fill="#111827" />
        <Rect x="104" y="150" width="102" height="6" rx="3" fill="#9CA3AF" />

        {/* 3 Pill Badges inside the Card: Face ID | Fingerprint | Pattern */}
        <Rect x="64" y="170" width="56" height="20" rx="7" fill="#F4F3FA" />
        <Circle cx="74" cy="180" r="4" fill="#7C5CFC" />
        <Rect x="82" y="178" width="30" height="4" rx="2" fill="#111827" />

        <Rect x="126" y="170" width="58" height="20" rx="7" fill="#F4F3FA" />
        <Circle cx="136" cy="180" r="4" fill="#22C55E" />
        <Rect x="144" y="178" width="32" height="4" rx="2" fill="#111827" />

        <Rect x="190" y="170" width="56" height="20" rx="7" fill="#F4F3FA" />
        <Circle cx="200" cy="180" r="4" fill="#F59E0B" />
        <Rect x="208" y="178" width="30" height="4" rx="2" fill="#111827" />

        {/* Simulated Royal Purple Bottom Button inside the Card */}
        <Rect x="64" y="204" width="182" height="36" rx="11" fill="#7C5CFC" />
        <Rect x="114" y="218" width="82" height="7" rx="3.5" fill="#FFFFFF" />
      </G>

      {/* Floating Shield Keyhole Element (Bottom Left) */}
      <G transform="rotate(-8 40 230)">
        <Circle cx="44" cy="230" r="18" fill="#161622" stroke="#7C5CFC" strokeWidth="2" />
        <Circle cx="44" cy="226" r="3.5" fill="#FBBF24" />
        <Rect x="42.5" y="228" width="3" height="7" rx="1.5" fill="#FBBF24" />
      </G>

      {/* Floating Sparkle Elements */}
      <Circle cx="26" cy="80" r="3" fill="#BBF7D0" />
      <Circle cx="284" cy="68" r="3.5" fill="#EDE9FE" />
      <Circle cx="282" cy="220" r="2.5" fill="#FEF3C7" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default RewireMark;
