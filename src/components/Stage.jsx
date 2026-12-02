// Camera stage: mirrored <video> + overlay children + loading / error states.
const MESSAGES = {
  starting: ['Starting camera', 'Allow camera access when your browser asks.'],
  loading: ['Loading hand tracking', 'Downloading the model, about 10 MB the first time.'],
};

export default function Stage({ videoRef, state, retry, showVideo = true, children }) {
  const { status, message, size } = state;
  const ar = size ? size.w / size.h : 16 / 9;
  const busy = status === 'starting' || status === 'loading';
  const failed = ['denied', 'nocamera', 'error'].includes(status);
  const title = status === 'denied' ? 'Camera access blocked' : status === 'nocamera' ? 'Camera unavailable' : 'Something went wrong';
  return (
    <div className="stage" style={{ '--ar': ar }}>
      <video ref={videoRef} playsInline muted className={`cam${showVideo ? '' : ' off'}`} />
      {children}
      {busy && (
        <div className="overlay">
          <div className="spinner" />
          <h3>{MESSAGES[status][0]}</h3>
          <p>{MESSAGES[status][1]}</p>
        </div>
      )}
      {failed && (
        <div className="overlay">
          <h3>{title}</h3>
          <p>{message}</p>
          <button className="btn primary" onClick={retry}>Try again</button>
        </div>
      )}
    </div>
  );
}
