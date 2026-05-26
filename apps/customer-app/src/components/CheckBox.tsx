import React from 'react';
import { StyleSheet, View, Text, type TextStyle, type ViewStyle } from 'react-native';
import BouncyCheckbox from 'react-native-bouncy-checkbox';

export interface CheckBoxProps {
  /** Whether the checkbox is checked */
  checked?: boolean;
  /** Callback when checkbox state changes */
  onPress?: (isChecked: boolean) => void;
  /** Text label next to the checkbox */
  text?: string;
  /** Size of the checkbox (default: 20) */
  size?: number;
  /** Fill color when checked (default: Hopper POS red) */
  fillColor?: string;
  /** Background color when unchecked */
  unfillColor?: string;
  /** Border color */
  borderColor?: string;
  /** Custom text style */
  textStyle?: TextStyle;
  /** Custom icon container style */
  iconStyle?: ViewStyle;
  /** Whether the checkbox is disabled */
  disabled?: boolean;
}

export const CheckBox: React.FC<CheckBoxProps> = ({
  checked,
  onPress,
  text,
  size = 20,
  fillColor = '#FFFFFF',
  unfillColor = 'transparent',
  borderColor = '#FFFFFF',
  textStyle,
  iconStyle,
  disabled = false,
}) => {
  return (
    <BouncyCheckbox
      // prevent the checkbox from expanding and keep it aligned
      style={{ marginRight: 8, alignSelf: 'flex-start' }}
      size={size}
      fillColor={fillColor}
      unFillColor={unfillColor}
      text={text}
      isChecked={!!checked}
      useBuiltInState={false}
      iconStyle={[styles.iconStyle, { borderColor }, iconStyle]}
      innerIconStyle={[styles.innerIconStyle, { borderColor }]}
      checkIconImageSource={undefined}
      iconComponent={
        checked ? (
          <View style={styles.checkmark}>
            <Text style={styles.checkmarkText}>✓</Text>
          </View>
        ) : null
      }
      textStyle={[styles.textStyle, textStyle]}
      onPress={() => {
        if (!disabled && onPress) {
          onPress(!checked);
        }
      }}
      disabled={!!disabled}
    />
  );
};

const styles = StyleSheet.create({
  iconStyle: {
    borderRadius: 4,
  },
  innerIconStyle: {
    borderWidth: 2,
    borderRadius: 4,
  },
  textStyle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    textDecorationLine: 'none',
    flexShrink: 1,
    flexWrap: 'wrap',
  },
  checkmark: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkmarkText: {
    color: '#2F5A44',
    fontSize: 14,
    fontWeight: '700',
  },
});
