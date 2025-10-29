import { useState, useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { uploadService } from '../services/upload';
import { useProcessingStore } from '../store';
import { validateFile } from '../utils/validation';
import { getFileType } from '../utils/file';

interface UploadProgress {
  [fileId: string]: number;
}

export const useFileUpload = (projectId: string = 'default-project') => {
  const [uploadProgress, setUploadProgress] = useState<UploadProgress>({});
  const addUploadedFile = useProcessingStore(state => state.addUploadedFile);
  const updateUploadedFile = useProcessingStore(state => state.updateUploadedFile);
  const addTask = useProcessingStore(state => state.addTask);

  // Destructure mutateAsync and other properties from useMutation.
  // TanStack Query guarantees that `mutateAsync` has a stable reference.
  const { mutateAsync, isPending, error } = useMutation({
    mutationFn: ({
      file,
      fileId,
    }: {
      file: File;
      fileId: string;
    }) => {
      // The upload service needs a callback to update progress
      return uploadService.uploadFile(
        file,
        projectId,
        (progress: number) => {
          console.log(`Upload progress for ${fileId}: ${progress}%`);
          setUploadProgress((prev) => ({ ...prev, [fileId]: progress }));
        }
      );
    },
    onSuccess: (data, variables) => {
      console.log("onSuccess data", data);
      console.log("Full response structure:", JSON.stringify(data, null, 2));
      console.log("Updating file status to completed for fileId:", variables.fileId);
      
      // Backend returns FileUploadResponse directly, not wrapped in { file, task }
      const serverFile = data as any;
      
      if (!serverFile || !serverFile.id) {
        console.error("Invalid response structure:", data);
        // Fallback: just update status to completed
        updateUploadedFile(variables.fileId, {
          status: 'completed'
        });
        return;
      }
      
      console.log("Server file data:", serverFile);
      
      // Replace the temporary file with the real file data from server
      updateUploadedFile(variables.fileId, {
        id: serverFile.id, // Use the real dataset ID from server
        name: serverFile.file_name || serverFile.name || variables.file.name,
        size: serverFile.file_size || variables.file.size,
        type: serverFile.file_type || 'csv',
        uploaded_at: serverFile.uploaded_at || new Date().toISOString(),
        status: 'completed'
      });
      
      // Create a task for tracking (since backend doesn't return one)
      const task = {
        id: serverFile.id,
        type: 'upload' as const,
        status: serverFile.status === 'ready' ? 'completed' as const : 'running' as const,
        progress: serverFile.processing_progress || 100,
        message: 'File uploaded successfully',
        created_at: serverFile.uploaded_at || new Date().toISOString(),
        updated_at: serverFile.uploaded_at || new Date().toISOString()
      };
      
      addTask(task);
      
      // Clear progress for the completed file
      setUploadProgress((prev) => {
        const newProgress = { ...prev };
        delete newProgress[variables.fileId];
        return newProgress;
      });
    },
    onError: (err, variables) => {
      console.error('Upload failed:', err);
      // Update file status to failed
      updateUploadedFile(variables.fileId, {
        status: 'failed'
      });
      // Also clear progress on error
      setUploadProgress((prev) => {
        const newProgress = { ...prev };
        delete newProgress[variables.fileId];
        return newProgress;
      });
    },
  });

  const uploadFile = useCallback(
    async (file: File) => {
      const validation = validateFile(file);
      if (!validation.valid) {
        throw new Error(validation.error);
      }

      const fileId = `${Date.now()}-${file.name}`;

      // Add a placeholder to the store immediately
      addUploadedFile({
        id: fileId,
        name: file.name,
        size: file.size,
        type: getFileType(file.name) || 'csv',
        uploaded_at: new Date().toISOString(),
        status: 'uploading',
      });

      // Use the stable mutateAsync function
      await mutateAsync({ file, fileId });
    },
    // The dependency array now uses stable functions.
    [addUploadedFile, mutateAsync]
  );

  const uploadFiles = useCallback(
    async (files: File[]) => {
      const uploadPromises = files.map((file) => uploadFile(file));
      await Promise.all(uploadPromises);
    },
    [uploadFile]
  );

  return {
    uploadFile,
    uploadFiles,
    uploadProgress,
    isUploading: isPending,
    error,
  };
};