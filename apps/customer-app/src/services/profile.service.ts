import { supabase } from '@/lib/supabase';
import type { Profile } from '@hopper/types';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'base64-arraybuffer';
import { Platform } from 'react-native';

const AVATARS_BUCKET = 'avatars';

export interface ProfileResult {
    success: boolean;
    error?: string;
    data?: Profile;
}

export interface AvatarUploadResult {
    success: boolean;
    error?: string;
    url?: string;
}

export const profileService = {
    /**
     * Get user profile by ID
     */
    async getProfile(userId: string): Promise<Profile | null> {
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', userId)
                .single();

            if (error) {
                console.error('Get profile error:', error);
                return null;
            }

            return data;
        } catch (error) {
            console.error('Get profile exception:', error);
            return null;
        }
    },

    /**
     * Update user profile
     */
    async updateProfile(
        userId: string,
        updates: Partial<Profile>
    ): Promise<ProfileResult> {
        try {
            const { data, error } = await supabase
                .from('profiles')
                .update({
                    ...updates,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', userId)
                .select()
                .single();

            if (error) throw error;

            return { success: true, data };
        } catch (error: any) {
            console.error('Update profile error:', error);
            return {
                success: false,
                error: error.message || 'Failed to update profile',
            };
        }
    },

    /**
     * Request permission to access image library
     */
    async requestMediaLibraryPermission(): Promise<boolean> {
        // On web, permissions are handled by the browser and the status returns 'undetermined'
        // so we should allow the picker to launch and let the browser handle it
        if (Platform.OS === 'web') {
            return true;
        }
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        return status === 'granted';
    },

    /**
     * Request permission to access camera
     */
    async requestCameraPermission(): Promise<boolean> {
        // Camera is not supported on web
        if (Platform.OS === 'web') {
            return false;
        }
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        return status === 'granted';
    },

    /**
     * Check if camera is available (not supported on web)
     */
    isCameraAvailable(): boolean {
        return Platform.OS !== 'web';
    },

    /**
     * Pick image from gallery
     */
    async pickImage(): Promise<string | null> {
        const hasPermission = await this.requestMediaLibraryPermission();
        if (!hasPermission) {
            return null;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
            base64: true,
        });

        if (result.canceled || !result.assets[0]) {
            return null;
        }

        return result.assets[0].base64 || null;
    },

    /**
     * Take photo with camera
     */
    async takePhoto(): Promise<string | null> {
        const hasPermission = await this.requestCameraPermission();
        if (!hasPermission) {
            return null;
        }

        const result = await ImagePicker.launchCameraAsync({
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
            base64: true,
        });

        if (result.canceled || !result.assets[0]) {
            return null;
        }

        return result.assets[0].base64 || null;
    },

    /**
     * Upload avatar image to Supabase storage
     */
    async uploadAvatar(
        userId: string,
        base64Image: string
    ): Promise<AvatarUploadResult> {
        try {
            const fileName = `${userId}/avatar-${Date.now()}.jpg`;

            // Convert base64 to ArrayBuffer
            const arrayBuffer = decode(base64Image);

            // Upload to Supabase Storage
            const { data, error: uploadError } = await supabase.storage
                .from(AVATARS_BUCKET)
                .upload(fileName, arrayBuffer, {
                    contentType: 'image/jpeg',
                    upsert: true,
                });

            if (uploadError) throw uploadError;

            // Get public URL
            const { data: urlData } = supabase.storage
                .from(AVATARS_BUCKET)
                .getPublicUrl(fileName);

            const publicUrl = urlData.publicUrl;

            // Update profile with new avatar URL
            const { error: updateError } = await supabase
                .from('profiles')
                .update({
                    avatar_url: publicUrl,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', userId);

            if (updateError) throw updateError;

            return { success: true, url: publicUrl };
        } catch (error: any) {
            console.error('Upload avatar error:', error);
            return {
                success: false,
                error: error.message || 'Failed to upload avatar',
            };
        }
    },

    /**
     * Delete current avatar from storage
     */
    async deleteAvatar(userId: string): Promise<ProfileResult> {
        try {
            // List all files in user's avatar folder
            const { data: files, error: listError } = await supabase.storage
                .from(AVATARS_BUCKET)
                .list(userId);

            if (listError) throw listError;

            // Delete all files in user's folder
            if (files && files.length > 0) {
                const filePaths = files.map((file) => `${userId}/${file.name}`);
                const { error: deleteError } = await supabase.storage
                    .from(AVATARS_BUCKET)
                    .remove(filePaths);

                if (deleteError) throw deleteError;
            }

            // Update profile to remove avatar URL
            const { error: updateError } = await supabase
                .from('profiles')
                .update({
                    avatar_url: null,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', userId);

            if (updateError) throw updateError;

            return { success: true };
        } catch (error: any) {
            console.error('Delete avatar error:', error);
            return {
                success: false,
                error: error.message || 'Failed to delete avatar',
            };
        }
    },
};