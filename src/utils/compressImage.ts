/**
 * Compress image using native Canvas API
 * No external dependencies needed
 */
export const compressImage = async (file: File): Promise<File> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    
    reader.onload = (event) => {
      const img = new Image();
      
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;
        
        // Resize if needed (max 1200px)
        const maxDimension = 1200;
        if (width > height && width > maxDimension) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else if (height > maxDimension) {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
        
        canvas.width = width;
        canvas.height = height;
        
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(file); // fallback to original
          return;
        }
        
        ctx.drawImage(img, 0, 0, width, height);
        
        // Compress and convert to blob
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(file);
              return;
            }
            
            // Only use compressed if smaller
            if (blob.size < file.size) {
              const compressedFile = new File([blob], file.name, {
                type: "image/jpeg",
                lastModified: Date.now(),
              });
              resolve(compressedFile);
            } else {
              resolve(file);
            }
          },
          "image/jpeg",
          0.8 // 80% quality
        );
      };
      
      img.onerror = () => {
        resolve(file); // fallback to original
      };
      
      const result = event.target?.result;
      if (typeof result === "string") {
        img.src = result;
      } else {
        resolve(file);
      }
    };
    
    reader.onerror = () => {
      resolve(file); // fallback to original
    };
    
    reader.readAsDataURL(file);
  });
};