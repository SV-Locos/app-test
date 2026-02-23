import { useEffect, useState } from 'react';
import './YouTubeDownload.css';

export default function YouTubeDownload({ onLoadJson }) {
  const [channelUrl, setChannelUrl] = useState('');
  const [maxVideos, setMaxVideos] = useState(10);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [downloadUrl, setDownloadUrl] = useState(null);
  const [downloadName, setDownloadName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => () => downloadUrl && URL.revokeObjectURL(downloadUrl), [downloadUrl]);

  const handleDownload = async () => {
    setError('');
    setStatus('');
    setProgress(0);
    setDownloadUrl(null);
    if (!channelUrl.trim()) {
      setError('Please enter a YouTube channel URL.');
      return;
    }
    setLoading(true);
    try {
      const max = Math.min(Math.max(parseInt(maxVideos, 10) || 10, 1), 100);
      const listRes = await fetch(
        `/api/youtube/channel-videos?url=${encodeURIComponent(channelUrl.trim())}&max=${max}`
      );
      if (!listRes.ok) throw new Error(await listRes.text());
      const list = await listRes.json();
      const videos = list.videos || [];
      if (!videos.length) throw new Error('No videos found for this channel.');

      const results = [];
      for (let i = 0; i < videos.length; i++) {
        const item = videos[i];
        setStatus(`Downloading ${i + 1}/${videos.length}: ${item.title}`);
        setProgress(Math.round((i / videos.length) * 100));
        const detailRes = await fetch(
          `/api/youtube/video-details?url=${encodeURIComponent(item.url)}`
        );
        if (!detailRes.ok) throw new Error(await detailRes.text());
        const detail = await detailRes.json();
        results.push({ ...detail });
      }

      const payload = {
        channel_url: channelUrl.trim(),
        fetched_at: new Date().toISOString(),
        videos: results,
      };

      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const name = `youtube_channel_${Date.now()}.json`;
      setDownloadName(name);
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setProgress(100);
      setStatus('Done. Download your JSON file below.');
      if (onLoadJson) onLoadJson(name, payload);
    } catch (err) {
      setError(err.message || 'Failed to download channel data.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="yt-download">
      <h2>YouTube Channel Download</h2>
      <p className="yt-help">
        Paste a YouTube channel URL (e.g. https://www.youtube.com/@veritasium),
        choose how many videos to fetch, and download the JSON file.
      </p>

      <label className="yt-label">
        Channel URL
        <input
          type="url"
          placeholder="https://www.youtube.com/@veritasium"
          value={channelUrl}
          onChange={(e) => setChannelUrl(e.target.value)}
          disabled={loading}
        />
      </label>

      <label className="yt-label">
        Max videos (1–100)
        <input
          type="number"
          min="1"
          max="100"
          value={maxVideos}
          onChange={(e) => setMaxVideos(e.target.value)}
          disabled={loading}
        />
      </label>

      <button className="yt-download-btn" onClick={handleDownload} disabled={loading}>
        {loading ? 'Downloading…' : 'Download Channel Data'}
      </button>

      {loading && (
        <div className="yt-progress">
          <progress value={progress} max="100" />
          <span>{progress}%</span>
        </div>
      )}

      {status && <p className="yt-status">{status}</p>}
      {error && <p className="yt-error">{error}</p>}

      {downloadUrl && (
        <a className="yt-download-link" href={downloadUrl} download={downloadName}>
          Download JSON
        </a>
      )}
    </div>
  );
}
