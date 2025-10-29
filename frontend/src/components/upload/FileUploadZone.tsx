import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, File, X } from 'lucide-react';
import { validateFiles } from '../../utils/validation';
import { formatFileSize } from '../../utils/formatting';
import { FILE_UPLOAD_CONFIG } from '../../utils/constants';

interface FileUploadZoneProps {
  onFilesSelected: (files: File[]) => void;
  selectedFiles: File[];
  onRemoveFile: (index: number) => void;
  maxFiles?: number;
  disabled?: boolean;
}

export const FileUploadZone: React.FC<FileUploadZoneProps> = ({
  onFilesSelected,
  selectedFiles,
  onRemoveFile,
  maxFiles = 5,
  disabled = false,
}) => {
  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      // Validate files
      const validation = validateFiles(acceptedFiles);
      
      if (!validation.valid) {
        // Show errors to user
        validation.errors.forEach((error) => {
          console.error(error);
          // TODO: Show toast notification with error
        });
        return;
      }

      // Check max files limit
      if (selectedFiles.length + acceptedFiles.length > maxFiles) {
        console.error(`Maximum ${maxFiles} files allowed`);
        // TODO: Show toast notification
        return;
      }

      onFilesSelected(acceptedFiles);
    },
    [onFilesSelected, selectedFiles.length, maxFiles]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: FILE_UPLOAD_CONFIG.ACCEPTED_FILE_TYPES,
    maxSize: FILE_UPLOAD_CONFIG.MAX_FILE_SIZE,
    disabled,
    multiple: true,
  });

  return (
    <div className="w-full space-y-4">
      {/* Dropzone */}
      <div
        {...getRootProps()}
        className={`
          border-2 border-dashed rounded-lg p-8 text-center cursor-pointer
          transition-colors duration-200
          ${isDragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-gray-400'}
          ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
        `}
      >
        <input {...getInputProps()} />
        
        <div className="flex flex-col items-center space-y-4">
          <Upload className={`w-12 h-12 ${isDragActive ? 'text-blue-500' : 'text-gray-400'}`} />
          
          <div>
            <p className="text-lg font-medium text-gray-700">
              {isDragActive ? 'Drop files here' : 'Drag & drop files here'}
            </p>
            <p className="text-sm text-gray-500 mt-1">
              or click to browse
            </p>
          </div>

          <div className="text-xs text-gray-500 space-y-1">
            <p>Supported formats: CSV, Excel (.xlsx, .xls), PDF</p>
            <p>Maximum file size: {FILE_UPLOAD_CONFIG.MAX_FILE_SIZE / (1024 * 1024)}MB</p>
            <p>Maximum files: {maxFiles}</p>
          </div>
        </div>
      </div>

      {/* Selected Files List */}
      {selectedFiles.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-gray-700">
            Selected Files ({selectedFiles.length})
          </h3>
          
          <div className="space-y-2">
            {selectedFiles.map((file, index) => (
              <div
                key={`${file.name}-${index}`}
                className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200"
              >
                <div className="flex items-center space-x-3 flex-1 min-w-0">
                  <File className="w-5 h-5 text-gray-400 flex-shrink-0" />
                  
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {file.name}
                    </p>
                    <p className="text-xs text-gray-500">
                      {formatFileSize(file.size)}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => onRemoveFile(index)}
                  disabled={disabled}
                  className="ml-4 p-1 hover:bg-gray-200 rounded transition-colors disabled:opacity-50"
                  aria-label="Remove file"
                >
                  <X className="w-4 h-4 text-gray-500" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
