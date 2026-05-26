import React, { useState } from "react";
import { View, Text, StyleSheet, type TextInputProps } from "react-native";
import { Input } from "./Input";
import type { LucideIcon } from "lucide-react-native";

interface InputFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  icon: LucideIcon;
  inputStyle?: any;
  containerStyle?: any;
}

export const InputField: React.FC<InputFieldProps> = ({
  label,
  icon: Icon,
  inputStyle,
  containerStyle,
  ...inputProps
}) => {
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View style={containerStyle}>
      <Text style={[styles.label, isFocused && styles.labelFocused]}>
        {label}
      </Text>
      <View style={[styles.inputContainer, isFocused && styles.inputContainerFocused]}>
        <View style={[styles.iconWrapper, isFocused && styles.iconWrapperFocused]}>
          <Icon width={20} height={20} color="#2F5A44" strokeWidth={2.5} />
        </View>
        <Input
          {...inputProps}
          onFocus={(e) => {
            setIsFocused(true);
            inputProps.onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            inputProps.onBlur?.(e);
          }}
          style={[styles.inputWithIcon, { outlineStyle: 'none' } as any, inputStyle]}
          containerStyle={styles.inputContainerOverride}
          placeholderTextColor={inputProps.placeholderTextColor || "#D1D5DB"}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  label: {
    fontSize: 10,
    fontWeight: "700",
    color: "rgba(255, 255, 255, 0.7)",
    marginBottom: 8,
    marginTop: 16,
    letterSpacing: 1.5,
    paddingLeft: 4,
  },
  labelFocused: {
    color: "rgba(255, 255, 255, 1)",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    height: 58,
    paddingHorizontal: 18,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  inputContainerFocused: {
    shadowColor: "#FFFFFF",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
    transform: [{ translateY: -1 }],
  },
  iconWrapper: {
    marginRight: 12,
    opacity: 0.4,
  },
  iconWrapperFocused: {
    opacity: 1,
    transform: [{ scale: 1.1 }],
  },
  inputWithIcon: {
    flex: 1,
    backgroundColor: "transparent",
    borderRadius: 0,
    paddingHorizontal: 0,
    paddingVertical: 0,
    fontSize: 14,
    fontWeight: "700",
    borderWidth: 0,
    borderColor: "transparent",
    color: "#2C2C2C",
    marginBottom: 0,
    height: 58,
  },
  inputContainerOverride: {
    marginBottom: 0,
    flex: 1,
  },
});
