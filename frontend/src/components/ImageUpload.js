import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, Image, FileImage } from 'lucide-react';
import axios from 'axios';

const ImageUpload = ({ onImageProcessed, onError, onLoadingChange, loading }) => {
  const [selectedFile, setSelectedFile] = useState(null);

  const processImage = useCallback(async (file) => {
    console.log('Processing image:', file.name, 'Size:', file.size, 'Type:', file.type);
    const formData = new FormData();
    formData.append('image', file); // Changed to 'image' to match Flask endpoint
    
    // Debug: log FormData contents
    console.log('FormData entries:');
    for (let pair of formData.entries()) {
      console.log(pair[0] + ': ' + pair[1]);
    }

    try {
      onLoadingChange(true);
      onError(null);

      console.log('Sending request to /api/extract_keypoints');
      const response = await axios.post('/api/extract_keypoints', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      console.log('Response received:', response.status, response.data);
      if (response.data.success) {
        onImageProcessed(response.data.image, response.data);
      } else {
        onError(response.data.error || 'Failed to process image');
      }
    } catch (error) {
      console.error('Error processing image:', error);
      console.error('Error response:', error.response?.data);
      onError(error.response?.data?.error || 'Failed to process image');
    } finally {
      onLoadingChange(false);
    }
  }, [onImageProcessed, onError, onLoadingChange]);

  const onDrop = useCallback((acceptedFiles) => {
    if (acceptedFiles.length > 0) {
      const file = acceptedFiles[0];
      setSelectedFile(file);
      processImage(file);
    }
  }, [processImage]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.bmp', '.gif']
    },
    multiple: false
  });

  const handleFileSelect = (event) => {
    const file = event.target.files[0];
    if (file) {
      setSelectedFile(file);
      processImage(file);
    }
  };

  return (
    <div className="upload-section" style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-start', gap: '32px', justifyContent: 'center' }}>
      {/* Drag and Drop Area (Full Width, Clickable) */}
      <div style={{ flex: 1, minWidth: 280, maxWidth: 500 }}>
        <div
          {...getRootProps()}
          className={`upload-area ${isDragActive ? 'dragover' : ''} ${loading ? 'loading' : ''}`}
          style={{ cursor: loading ? 'not-allowed' : 'pointer' }}
        >
          <input {...getInputProps()} />
          <div className="upload-content">
            {loading ? (
              <>
                <div className="loading-spinner">⏳</div>
                <div className="upload-text">Processing image...</div>
              </>
            ) : (
              <>
                <Upload size={48} className="upload-icon" />
                <div className="upload-text">
                  {isDragActive
                    ? "Drop the image here..."
                    : "Drag & drop or click to select an image"}
                </div>
              </>
            )}
          </div>
        </div>
        {/* File feedback under the upload area */}
        {selectedFile && (
          <div style={{ marginTop: '15px', padding: '10px', background: '#f8f9fa', borderRadius: '8px', width: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Image size={20} style={{ color: '#6c757d' }} />
              <div>
                <div style={{ fontWeight: '500' }}>{selectedFile.name}</div>
                <div style={{ fontSize: '0.9rem', color: '#6c757d' }}>
                  {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ImageUpload;
