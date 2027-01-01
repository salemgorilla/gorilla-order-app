type Props = {
  onSubmit: () => void;
  disabled?: boolean;
  isLoading?: boolean;
  /**
   * Artwork upload percentage, or null when nothing is uploading. A 60 MB
   * file takes real time; a button reading "Sending your request…" for a minute
   * with no movement reads as a hang, and people click away.
   */
  uploadProgress?: number | null;
};

/**
 * The button that sends the order: the main button, full width. While it is
 * sending it goes ash with gray words, and the words say what it is doing.
 */
export default function SubmitButton({
  onSubmit,
  disabled = false,
  isLoading = false,
  uploadProgress = null,
}: Props) {
  const inactive = disabled || isLoading;

  return (
    <button
      type="button"
      onClick={onSubmit}
      disabled={inactive}
      className="btn btn-main w-full py-5 text-lede"
    >
      {isLoading ? (
        <span>
          {typeof uploadProgress === "number"
            ? `Uploading artwork ${Math.round(uploadProgress)}%`
            : "Sending your request…"}
        </span>
      ) : (
        "Request quote"
      )}
    </button>
  );
}
