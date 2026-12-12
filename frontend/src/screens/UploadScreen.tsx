import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { GolfBallSpinner } from '../components/ui/GolfBallSpinner';
import { IOS_SPRING, STAGGER_CONTAINER, STAGGER_ITEM } from '../components/ui/motion';
import type { ClubType, ViewMode } from '../types/telemetry';

interface UploadScreenProps {
  viewMode: ViewMode;
  clubType: ClubType;
  onChangeViewMode: (mode: ViewMode) => void;
  onChangeClubType: (club: ClubType) => void;
  onBack: () => void;
  onAnalyzeBatch: (
    files: File[],
    onProgress: (pct: number, stage: string) => void
  ) => Promise<void>;
}

const CLUBS: ClubType[] = ['7 Iron', 'Driver', 'PW'];

function extractFirstFrame(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = objectUrl;

    let settled = false;
    const finish = (result: string | null) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute('src');
      video.load();
      resolve(result);
    };

    const timeout = window.setTimeout(() => finish(null), 3500);

    const captureFrame = () => {
      try {
        const vw = video.videoWidth;
        const vh = video.videoHeight;
        if (!vw || !vh) {
          window.clearTimeout(timeout);
          finish(null);
          return;
        }
        const maxDim = 480;
        const scale = Math.min(1, maxDim / Math.max(vw, vh));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(vw * scale);
        canvas.height = Math.round(vh * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          window.clearTimeout(timeout);
          finish(null);
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        window.clearTimeout(timeout);
        finish(dataUrl);
      } catch {
        window.clearTimeout(timeout);
        finish(null);
      }
    };

    video.addEventListener('loadeddata', () => {
      if (video.duration && video.duration > 0.15) {
        video.currentTime = 0.1;
      } else {
        captureFrame();
      }
    });

    video.addEventListener('seeked', captureFrame);
    video.addEventListener('error', () => {
      window.clearTimeout(timeout);
      finish(null);
    });
  });
}

export const UploadScreen: React.FC<UploadScreenProps> = ({
  viewMode,
  clubType,
  onChangeViewMode,
  onChangeClubType,
  onBack,
  onAnalyzeBatch,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressStage, setProgressStage] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    selectedFiles.forEach((file) => {
      const key = `${file.name}-${file.size}-${file.lastModified}`;
      if (previews[key]) return;
      extractFirstFrame(file).then((dataUrl) => {
        if (!cancelled && dataUrl) {
          setPreviews((prev) => ({ ...prev, [key]: dataUrl }));
        }
      });
    });
    return () => {
      cancelled = true;
    };
  }, [selectedFiles, previews]);

  useEffect(() => {
    if (!isAnalyzing) {
      setElapsedSec(0);
      return;
    }
    const start = Date.now();
    const timer = window.setInterval(() => {
      const sec = (Date.now() - start) / 1000;
      setElapsedSec(sec);
      setProgressPct((prev) => {
        if (prev >= 98) return prev;
        const tau = viewMode === 'rear' ? 28.0 : 9.0;
        const target = Math.min(98, Math.round(18 + 80 * (1 - Math.exp(-sec / tau))));
        return Math.max(prev, target);
      });
      if (sec < 3.0) {
        setProgressStage('Detecting swing impact & pose landmarks...');
      } else if (viewMode === 'rear' && sec < 15.0) {
        setProgressStage('Segmenting club & ball with SAM 2.1...');
      } else if (viewMode === 'rear') {
        setProgressStage('Tracking ball flight & rendering 3x slow-mo...');
      } else if (sec < 8.0) {
        setProgressStage('Computing biomechanics & rendering 3x slow-mo...');
      } else {
        setProgressStage('Consulting DeepSeek-V3 PGA Coach...');
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [isAnalyzing, viewMode]);

  const handleFilesPicked = (fileList: FileList | null, append = false) => {
    if (!fileList || fileList.length === 0) return;
    const incoming = Array.from(fileList);
    setSelectedFiles((prev) => {
      const merged = append ? [...prev, ...incoming] : incoming;
      return merged.slice(0, 5);
    });
    setErrorMessage(null);
    toast.success(`${incoming.length === 1 ? 'Video' : `${incoming.length} videos`} ready`);
  };

  const handleRemoveFile = (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFilesPicked(e.dataTransfer.files, selectedFiles.length > 0 && selectedFiles.length < 5);
  };

  const handleAnalyzeClick = async () => {
    if (selectedFiles.length === 0) {
      fileInputRef.current?.click();
      return;
    }
    setErrorMessage(null);
    setIsAnalyzing(true);
    setProgressPct(12);
    setProgressStage(
      selectedFiles.length === 1
        ? 'Uploading swing video...'
        : `Uploading ${selectedFiles.length} swing videos...`
    );
    try {
      await onAnalyzeBatch(selectedFiles, (pct, stage) => {
        setProgressPct(pct);
        setProgressStage(stage);
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Swing analysis failed.';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const totalSizeMb = selectedFiles.reduce((acc, f) => acc + f.size, 0) / (1024 * 1024);

  const ctaLabel = isAnalyzing
    ? 'Analyzing Swing...'
    : selectedFiles.length === 0
      ? 'Select Swing Video (1–5)'
      : selectedFiles.length === 1
        ? 'Analyze Swing Video'
        : `Analyze ${selectedFiles.length}-Video Batch`;

  return (
    <motion.div
      variants={STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="flex-1 flex flex-col justify-between gap-gutter-xl pb-4"
    >
      {/* Component 1: Top Contextual Bar + Segmented Angle Toggle + Club Selector */}
      <motion.header variants={STAGGER_ITEM} className="flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-md">
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            transition={IOS_SPRING}
            onClick={onBack}
            aria-label="Back to Home"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container border border-outline text-on-surface hover-surface"
          >
            <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
              arrow_back
            </span>
          </motion.button>
          <h1 className="font-headline text-title-lg text-on-surface">Capture Swing</h1>
          <div className="w-11" aria-hidden="true" />
        </div>

        {/* Segmented Toggle: Lateral (Technique) vs Rear (Distance & Flight) */}
        <div
          className="grid grid-cols-2 p-gutter-xs rounded-full bg-surface-container border border-outline gap-gutter-xs card-3d-sm"
          role="tablist"
          aria-label="Camera angle mode"
        >
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={IOS_SPRING}
            role="tab"
            aria-selected={viewMode === 'lateral'}
            onClick={() => onChangeViewMode('lateral')}
            className={
              viewMode === 'lateral'
                ? 'min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-emerald text-on-emerald font-label text-label-md text-center'
                : 'min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-transparent text-on-surface-muted font-label text-label-md hover-text-light text-center'
            }
          >
            <span>Lateral (Technique)</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            transition={IOS_SPRING}
            role="tab"
            aria-selected={viewMode === 'rear'}
            onClick={() => onChangeViewMode('rear')}
            className={
              viewMode === 'rear'
                ? 'min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-emerald text-on-emerald font-label text-label-md text-center'
                : 'min-h-[44px] px-gutter-md py-gutter-sm rounded-full bg-transparent text-on-surface-muted font-label text-label-md hover-text-light text-center'
            }
          >
            <span>Rear (Distance &amp; Flight)</span>
          </motion.button>
        </div>

        {/* Club Selector Pills */}
        <div className="flex items-center justify-center gap-gutter-sm" role="group" aria-label="Select club">
          {CLUBS.map((club) => {
            const active = clubType === club;
            return (
              <motion.button
                key={club}
                type="button"
                whileTap={{ scale: 0.95 }}
                transition={IOS_SPRING}
                aria-pressed={active}
                onClick={() => onChangeClubType(club)}
                className={
                  active
                    ? 'min-h-[44px] px-gutter-lg py-gutter-sm rounded-full bg-emerald text-on-emerald font-label text-label-md'
                    : 'min-h-[44px] px-gutter-lg py-gutter-sm rounded-full bg-surface-container border border-outline text-on-surface-muted font-label text-label-md hover-text-light'
                }
              >
                <span>{club}</span>
              </motion.button>
            );
          })}
        </div>
      </motion.header>

      {/* Component 2: Large Clean Rounded Video Dropzone / Camera Preview Frame */}
      <motion.main variants={STAGGER_ITEM} className="flex-1 flex flex-col justify-center gap-gutter-md">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => !isAnalyzing && fileInputRef.current?.click()}
          className={`relative w-full min-h-96 rounded-xl bg-surface-container/80 backdrop-blur-md border transition-colors duration-100 flex flex-col items-center justify-between p-gutter-xl overflow-hidden cursor-pointer card-3d ${
            isDragging ? 'border-lime' : 'border-outline'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="video/*,.mp4,.mov,.m4v"
            className="hidden"
            onChange={(e) => {
              handleFilesPicked(e.target.files, selectedFiles.length > 0 && selectedFiles.length < 5);
              e.target.value = '';
            }}
          />

          {/* Top Badge */}
          <span
            role="status"
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-surface-container border border-outline text-on-surface font-label text-label-sm z-10 tabular-nums"
          >
            <span className="w-2 h-2 rounded-full bg-lime inline-block" aria-hidden="true" />
            <span>
              {selectedFiles.length === 0
                ? 'Upload 1 to 5 swing videos'
                : selectedFiles.length === 1
                  ? `1 video ready (${totalSizeMb.toFixed(1)} MB)`
                  : `${selectedFiles.length} videos ready (${totalSizeMb.toFixed(1)} MB)`}
            </span>
          </span>

          {/* Dashed Neon-Lime Framing Guide + First-Frame Video Preview / Golf Ball Spinner */}
          <div className="my-auto relative w-full max-w-[280px] min-h-64 flex flex-col items-center justify-center gap-gutter-md py-gutter-md">
            {(isAnalyzing || selectedFiles.length === 0) && (
              <svg
                viewBox="0 0 240 240"
                className="absolute inset-0 w-full h-full pointer-events-none"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <rect
                  x="20"
                  y="20"
                  width="200"
                  height="200"
                  rx="20"
                  stroke="#A3E635"
                  strokeOpacity="0.45"
                  strokeWidth="2"
                  strokeDasharray="8 6"
                />
                <path
                  d="M8 34 V14 C8 10.6863 10.6863 8 14 8 H34"
                  stroke="#A3E635"
                  strokeOpacity="0.45"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <path
                  d="M206 8 H226 C229.314 8 232 10.6863 232 14 V34"
                  stroke="#A3E635"
                  strokeOpacity="0.45"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <path
                  d="M8 206 V226 C8 229.314 10.6863 232 14 232 H34"
                  stroke="#A3E635"
                  strokeOpacity="0.45"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <path
                  d="M206 232 H226 C229.314 232 232 229.314 232 226 V206"
                  stroke="#A3E635"
                  strokeOpacity="0.45"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
            )}

            {isAnalyzing ? (
              <GolfBallSpinner size={88} />
            ) : selectedFiles.length === 0 ? (
              <>
                <div className="w-16 h-16 rounded-full bg-surface-container-high border border-lime/45 flex items-center justify-center text-lime z-10">
                  <span className="material-symbols-outlined" style={{ fontSize: '32px' }} aria-hidden="true">
                    cloud_upload
                  </span>
                </div>
                <p className="font-body text-body-sm text-on-surface-muted text-center max-w-[185px] z-10">
                  Drop 1–5 swing videos here or tap to import
                </p>
              </>
            ) : selectedFiles.length === 1 ? (
              (() => {
                const file = selectedFiles[0];
                const key = `${file.name}-${file.size}-${file.lastModified}`;
                const thumb = previews[key];
                return (
                  <div className="w-full flex flex-col items-center gap-gutter-sm z-10">
                    <div className="relative w-full h-56 rounded-xl overflow-hidden border border-lime/50 bg-[#0A100D] card-3d-sm">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={`First frame preview of ${file.name}`}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-lime">
                          <span className="material-symbols-outlined" style={{ fontSize: '32px' }}>
                            movie
                          </span>
                          <span className="font-label text-label-sm text-on-surface-muted">
                            Loading frame...
                          </span>
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-surface/85 via-transparent to-surface/20 pointer-events-none" />
                      <button
                        type="button"
                        onClick={(e) => handleRemoveFile(0, e)}
                        aria-label={`Remove ${file.name}`}
                        className="absolute top-2 right-2 w-9 h-9 rounded-full bg-surface/85 backdrop-blur-md border border-outline text-on-surface inline-flex items-center justify-center tactile-press"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>
                          close
                        </span>
                      </button>
                      <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 px-gutter-md py-1 rounded-full bg-surface/85 backdrop-blur-md border border-outline text-on-surface font-label text-label-sm truncate">
                          <span className="w-2 h-2 rounded-full bg-lime shrink-0" aria-hidden="true" />
                          <span className="truncate">1. {file.name}</span>
                        </span>
                      </div>
                    </div>
                    <p className="font-body text-body-sm text-on-surface-muted text-center">
                      First frame verified — analyze now or add up to 4 more
                    </p>
                  </div>
                );
              })()
            ) : (
              <div className="w-full flex flex-col items-center gap-gutter-sm z-10">
                <div className="grid grid-cols-2 gap-gutter-sm w-full">
                  {selectedFiles.map((file, idx) => {
                    const key = `${file.name}-${file.size}-${file.lastModified}`;
                    const thumb = previews[key];
                    return (
                      <div
                        key={key}
                        className="relative h-28 rounded-lg overflow-hidden border border-outline bg-[#0A100D] card-3d-sm"
                      >
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={`First frame preview of ${file.name}`}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-lime">
                            <span className="material-symbols-outlined" style={{ fontSize: '24px' }}>
                              movie
                            </span>
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-surface/85 via-transparent to-transparent pointer-events-none" />
                        <button
                          type="button"
                          onClick={(e) => handleRemoveFile(idx, e)}
                          aria-label={`Remove ${file.name}`}
                          className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-surface/85 backdrop-blur-md border border-outline text-on-surface inline-flex items-center justify-center tactile-press"
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>
                            close
                          </span>
                        </button>
                        <span className="absolute bottom-1.5 left-1.5 right-1.5 truncate px-2 py-0.5 rounded-full bg-surface/80 backdrop-blur-sm text-on-surface font-label text-[11px]">
                          {idx + 1}. {file.name}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="font-body text-body-sm text-on-surface-muted text-center">
                  {selectedFiles.length} videos queued for batch analysis
                </p>
              </div>
            )}
          </div>

          {isAnalyzing ? (
            <div className="w-full max-w-xs flex flex-col gap-gutter-xs z-10">
              <p className="font-body text-[12px] text-on-surface-muted text-center pb-0.5">
                {progressStage}
              </p>
              <div className="w-full h-2 rounded-full bg-surface-container-high overflow-hidden">
                <div
                  className="h-full bg-lime transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between px-1">
                <span className="font-label text-label-sm text-on-surface-muted tabular-nums">
                  {elapsedSec.toFixed(1)}s
                </span>
                <span className="font-label text-label-sm text-lime tabular-nums">
                  {progressPct}%
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-gutter-sm z-10">
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                transition={IOS_SPRING}
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                className="min-h-[44px] inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-full bg-surface-container-high border border-outline text-on-surface font-label text-label-md hover-border-emerald"
              >
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden="true">
                  upload_file
                </span>
                <span>
                  {selectedFiles.length === 0
                    ? 'Upload Video'
                    : selectedFiles.length < 5
                      ? `Add Video (${selectedFiles.length}/5)`
                      : '5/5 Videos Ready'}
                </span>
              </motion.button>

              {selectedFiles.length > 0 && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  transition={IOS_SPRING}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFiles([]);
                    toast('Cleared selected videos');
                  }}
                  className="min-h-[44px] inline-flex items-center px-gutter-md py-gutter-sm rounded-full bg-surface-container border border-outline text-on-surface-muted font-label text-label-sm hover-text-light"
                >
                  Clear
                </motion.button>
              )}
            </div>
          )}
        </div>

        {errorMessage && (
          <p className="font-body text-body-sm text-error text-center">{errorMessage}</p>
        )}
      </motion.main>

      {/* Component 3: One Bold Neon-Lime Action Button */}
      <motion.footer variants={STAGGER_ITEM}>
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          transition={IOS_SPRING}
          disabled={isAnalyzing}
          onClick={handleAnalyzeClick}
          style={{ boxShadow: '0 0 28px rgba(163, 230, 53, 0.28)' }}
          className="w-full min-h-[52px] inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-lg rounded-full bg-lime text-on-lime font-label text-label-lg hover-opacity-90 disabled:opacity-50"
        >
          <span>{ctaLabel}</span>
        </motion.button>
      </motion.footer>
    </motion.div>
  );
};
