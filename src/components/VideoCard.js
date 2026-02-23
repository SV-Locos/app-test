import './VideoCard.css';

export default function VideoCard({ video }) {
  return (
    <a className="video-card" href={video.video_url} target="_blank" rel="noreferrer">
      {video.thumbnail_url ? (
        <img src={video.thumbnail_url} alt={video.title} />
      ) : (
        <div className="video-card-placeholder">No thumbnail</div>
      )}
      <div className="video-card-info">
        <h4>{video.title}</h4>
        <span>Open on YouTube</span>
      </div>
    </a>
  );
}
