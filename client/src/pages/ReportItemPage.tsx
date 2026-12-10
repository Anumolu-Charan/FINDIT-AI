import {
  AlertCircle,
  CheckCircle2,
  Lock,
  Sparkles,
  Upload,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { LocationPinPicker } from '../components/LocationPinPicker';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { uploadItemImage } from '../lib/supabase';
import { ITEM_CATEGORIES, ItemCategory, ItemRecord } from '../types';

interface PipelineResponse {
  item: ItemRecord;
  aiPipeline: {
    analysis: {
      item_name: string;
      category: string;
      color: string;
      brand: string;
      visual_features: string[];
      description: string;
    };
    matchesCreated: number;
    topConfidence: number | null;
    stages: Array<{ agent: string; stage: string; status: string; summary: string; duration_ms: number }>;
  } | null;
  aiWarning: string | null;
}

export function ReportItemPage({ mode }: { mode: 'lost' | 'found' }) {
  const { user } = useAuth();
  const isFound = mode === 'found';

  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState<ItemCategory>('Electronics');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('');
  const [brand, setBrand] = useState('');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [eventDate, setEventDate] = useState(new Date().toISOString().slice(0, 10));
  const [approximateTime, setApproximateTime] = useState('');
  const [privateDetails, setPrivateDetails] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PipelineResponse | null>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setResult(null);

    if (!imageFile) {
      setError('Please upload an image of the item so Item Detective AI can inspect it.');
      return;
    }
    if (isFound && privateDetails.trim().length < 5) {
      setError('Please enter private identifying details for ownership verification.');
      return;
    }

    setSubmitting(true);
    try {
      const uploaded = await uploadItemImage(imageFile, user.id);

      const res = await apiRequest<PipelineResponse>('/api/items', {
        method: 'POST',
        body: JSON.stringify({
          type: mode,
          item_name: itemName.trim(),
          category,
          description: description.trim(),
          color: color.trim(),
          brand: brand.trim() || null,
          location: location.trim(),
          latitude,
          longitude,
          event_date: eventDate,
          approximate_time: approximateTime.trim() || null,
          image_url: uploaded.publicUrl,
          image_path: uploaded.path,
          private_details: isFound ? privateDetails.trim() : null,
        }),
      });

      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title={isFound ? 'Report Found Item' : 'Report Lost Item'}
      subtitle={
        isFound
          ? 'Help return a found belonging safely. Private identifying details remain hidden from public view.'
          : 'Provide details and a photo so FindIt AI agents can scan for matching found items.'
      }
    >
      {result ? (
        <div className="glass-card rounded-2xl p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-emerald-500/15 p-2.5 text-emerald-300">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">
                {isFound ? 'Found' : 'Lost'} Item Reported Successfully!
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                Unique Tracking ID:{' '}
                <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono font-bold text-cyan-300">
                  {result.item.tracking_code}
                </span>
              </p>
            </div>
          </div>

          {result.aiWarning && (
            <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
              {result.aiWarning}
            </div>
          )}

          {result.aiPipeline && (
            <div className="mt-6 space-y-5">
              <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-violet-200">
                  <Sparkles className="h-4 w-4 text-cyan-300" />
                  Agent 1 (Item Detective) Analysis
                </div>
                <p className="mt-2 text-sm text-slate-200">{result.aiPipeline.analysis.description}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {result.aiPipeline.analysis.visual_features.map((feat) => (
                    <span
                      key={feat}
                      className="rounded-lg border border-white/10 bg-[#050816]/70 px-2.5 py-1 text-xs text-slate-200"
                    >
                      {feat}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-5">
                <h3 className="text-sm font-semibold text-white">AgentOrchestrator Pipeline Log</h3>
                <div className="mt-3 space-y-2.5">
                  {result.aiPipeline.stages.map((s) => (
                    <div key={s.stage} className="flex items-start justify-between gap-4 text-xs">
                      <div>
                        <span className="font-semibold text-cyan-300">{s.agent}: </span>
                        <span className="text-slate-300">{s.summary}</span>
                      </div>
                      <span className="shrink-0 font-mono text-slate-500">{s.duration_ms}ms</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/matches"
              className="rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white"
            >
              View AI Matches {result.aiPipeline?.matchesCreated ? `(${result.aiPipeline.matchesCreated})` : ''}
            </Link>
            <Link
              to="/my-reports"
              className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/5"
            >
              Go to My Reports
            </Link>
            <button
              onClick={() => {
                setResult(null);
                setItemName('');
                setDescription('');
                setColor('');
                setBrand('');
                setLocation('');
                setLatitude(null);
                setLongitude(null);
                setPrivateDetails('');
                setImageFile(null);
                setPreviewUrl(null);
              }}
              className="rounded-xl border border-white/10 px-5 py-2.5 text-sm text-slate-300 hover:bg-white/5"
            >
              Report Another Item
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="glass-card rounded-2xl p-6 sm:p-8 space-y-6">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Item Name *</label>
              <input
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g., Black Sony WH-1000XM5 Headphones"
                className="w-full rounded-xl border border-white/10 bg-[#050816]/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Category *</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ItemCategory)}
                className="w-full rounded-xl border border-white/10 bg-[#050816]/80 px-4 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Color *</label>
              <input
                type="text"
                required
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="e.g., Matte Black with silver hinge"
                className="w-full rounded-xl border border-white/10 bg-[#050816]/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Brand (Optional)</label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g., Sony, Apple, Herschel"
                className="w-full rounded-xl border border-white/10 bg-[#050816]/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                {isFound ? 'Found Location *' : 'Last Seen Location *'}
              </label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Central Library 2nd Floor Study Area"
                className="w-full rounded-xl border border-white/10 bg-[#050816]/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  {isFound ? 'Date Found *' : 'Date Lost *'}
                </label>
                <input
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#050816]/80 px-3 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Approx. Time</label>
                <input
                  type="text"
                  value={approximateTime}
                  onChange={(e) => setApproximateTime(e.target.value)}
                  placeholder="e.g., 3:30 PM"
                  className="w-full rounded-xl border border-white/10 bg-[#050816]/80 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <LocationPinPicker
            latitude={latitude}
            longitude={longitude}
            onLocationSelect={({ latitude: nextLat, longitude: nextLng, suggestedAddress }) => {
              setLatitude(nextLat);
              setLongitude(nextLng);
              if (suggestedAddress) {
                setLocation(suggestedAddress);
              }
            }}
          />

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Public Description *
            </label>
            <textarea
              required
              minLength={10}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                isFound
                  ? 'Describe general appearance only. Keep specific hidden markings in the Private Identifying Details box below.'
                  : 'Describe the item, condition, accessories, and circumstances when it went missing.'
              }
              className="w-full rounded-xl border border-white/10 bg-[#050816]/80 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>

          {isFound && (
            <div className="rounded-2xl border border-cyan-500/30 bg-cyan-500/5 p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
                <Lock className="h-4 w-4 text-cyan-300" />
                Private Identifying Details (Required • Never Shown Publicly)
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Enter hidden details only the real owner would know (e.g., scratch on the bottom corner,
                sticker inside pocket, contents, lock screen description). Used strictly by our Ownership
                Verification Agent.
              </p>
              <textarea
                required
                minLength={5}
                rows={3}
                value={privateDetails}
                onChange={(e) => setPrivateDetails(e.target.value)}
                placeholder="e.g., Small lightning bolt sticker under the case lid and a frayed USB-C cable inside the zipper pouch."
                className="mt-3 w-full rounded-xl border border-cyan-500/30 bg-[#050816]/90 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Upload Image *</label>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-[#050816]/60 p-6 transition hover:border-violet-500/50">
              {previewUrl ? (
                <div className="flex flex-col items-center gap-3">
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="h-44 rounded-xl object-contain border border-white/10"
                  />
                  <span className="text-xs text-cyan-300">Click to replace image</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2 text-center">
                  <Upload className="h-7 w-7 text-violet-400" />
                  <p className="text-sm font-medium text-slate-200">
                    Click to upload an item image (JPG, PNG, WebP up to 5MB)
                  </p>
                  <p className="text-xs text-slate-500">
                    Gemini Vision analyzes visual attributes for accurate AI matching
                  </p>
                </div>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-500 py-3.5 text-sm font-semibold text-white shadow-glow transition hover:opacity-95 disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            {submitting
              ? 'Uploading & Running Multi-Agent AI Pipeline...'
              : `Submit ${isFound ? 'Found' : 'Lost'} Report & Run AI Analysis`}
          </button>
        </form>
      )}
    </AppShell>
  );
}
