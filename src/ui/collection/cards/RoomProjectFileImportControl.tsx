import { useRef, type ReactNode } from 'react';
import { canUseNativeSystemFilePicker, pickNativeSystemFiles } from '../../../native/systemPickedFiles';

type FileImportControlProps = {
  className: string;
  accept?: string;
  disabled: boolean;
  multiple?: boolean;
  role?: string;
  onFiles: (files: File[]) => void | Promise<void>;
  children: ReactNode;
};

export function FileImportControl({
  className,
  accept,
  disabled,
  multiple = false,
  role,
  onFiles,
  children
}: FileImportControlProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const openPicker = async () => {
    if (disabled) return;
    if (canUseNativeSystemFilePicker()) {
      const files = await pickNativeSystemFiles({ accept, multiple });
      if (files.length > 0) {
        await onFiles(files);
      }
      return;
    }
    inputRef.current?.click();
  };
  return (
    <>
      <button
        type="button"
        className={`${className} room-project-file-import-action`}
        role={role}
        aria-disabled={disabled}
        disabled={disabled}
        onClick={() => { void openPicker(); }}
      >
        {children}
      </button>
      <input
        ref={inputRef}
        className="room-project-file-import-input"
        type="file"
        multiple={multiple}
        accept={accept}
        disabled={disabled}
        aria-hidden="true"
        tabIndex={-1}
        onChange={(event) => {
          const files = event.currentTarget.files ? Array.from(event.currentTarget.files) : [];
          event.currentTarget.value = '';
          void onFiles(files);
        }}
      />
    </>
  );
}
