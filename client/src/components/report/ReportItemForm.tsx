import { AlertCircle, Lock, Sparkles, Upload } from 'lucide-react';
import { ChangeEvent, FormEvent } from 'react';
import { ITEM_CATEGORIES, ItemCategory } from '../../types';
import { LocationPinPicker } from '../LocationPinPicker';

export interface ReportFormValues {
  itemName: string;
  category: ItemCategory;
  description: string;
  color: string;
  brand: string;
  location: string;
  latitude: number | null;
  longitude: number | null;
  eventDate: string;
  approximateTime: string;
  privateDetails: string;
  previewUrl: string | null;
}

interface ReportItemFormProps {
  isFound: boolean;
  values: ReportFormValues;
  submitting: boolean;
  error: string | null;
  onChange: <K extends keyof ReportFormValues>(field: K, value: ReportFormValues[K]) => void;
  onFileChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onSubmit: (e: FormEvent) => void;
}

export function ReportItemForm({
  isFound,
  values,
  submitting,
  error,
  onChange,
  onFileChange,
  onSubmit,
}: ReportItemFormProps) {
  return (
    <form onSubmit={onSubmit} className="glass-card rounded-2xl p-6 sm:p-8 space-y-6">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <label htmlFor="report-item-name" className="mb-1.5 block text-xs font-medium text-slate-300">
            Item Name *
          </label>
          <input
            id="report-item-name"
            type="text"
            required
            value={values.itemName}
            onChange={(e) => onChange('itemName', e.target.value)}
            placeholder="e.g., Black Sony WH-1000XM5 Headphones"
            className="w-full rounded-xl border border-white/10 bg-[#050816]/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="report-category" className="mb-1.5 block text-xs font-medium text-slate-300">
            Category *
          </label>
          <select
            id="report-category"
            value={values.category}
            onChange={(e) => onChange('category', e.target.value as ItemCategory)}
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
          <label htmlFor="report-color" className="mb-1.5 block text-xs font-medium text-slate-300">
            Color *
          </label>
          <input
            id="report-color"
            type="text"
            required
            value={values.color}
            onChange={(e) => onChange('color', e.target.value)}
            placeholder="e.g., Matte Black with silver hinge"
            className="w-full rounded-xl border border-white/10 bg-[#050816]/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="report-brand" className="mb-1.5 block text-xs font-medium text-slate-300">
            Brand (Optional)
          </label>
          <input
            id="report-brand"
            type="text"
            value={values.brand}
            onChange={(e) => onChange('brand', e.target.value)}
            placeholder="e.g., Sony, Apple, Herschel"
            className="w-full rounded-xl border border-white/10 bg-[#050816]/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="report-location" className="mb-1.5 block text-xs font-medium text-slate-300">
            {isFound ? 'Found Location *' : 'Last Seen Location *'}
          </label>
          <input
            id="report-location"
            type="text"
            required
            value={values.location}
            onChange={(e) => onChange('location', e.target.value)}
            placeholder="e.g., Central Library 2nd Floor Study Area"
            className="w-full rounded-xl border border-white/10 bg-[#050816]/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="report-date" className="mb-1.5 block text-xs font-medium text-slate-300">
              {isFound ? 'Date Found *' : 'Date Lost *'}
            </label>
            <input
              id="report-date"
              type="date"
              required
              value={values.eventDate}
              onChange={(e) => onChange('eventDate', e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#050816]/80 px-3 py-2.5 text-sm text-white focus:border-violet-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="report-time" className="mb-1.5 block text-xs font-medium text-slate-300">
              Approx. Time
            </label>
            <input
              id="report-time"
              type="text"
              value={values.approximateTime}
              onChange={(e) => onChange('approximateTime', e.target.value)}
              placeholder="e.g., 3:30 PM"
              className="w-full rounded-xl border border-white/10 bg-[#050816]/80 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-violet-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      <LocationPinPicker
        latitude={values.latitude}
        longitude={values.longitude}
        onLocationSelect={({ latitude, longitude, suggestedAddress }) => {
          onChange('latitude', latitude);
          onChange('longitude', longitude);
          if (suggestedAddress) {
            onChange('location', suggestedAddress);
          }
        }}
      />

      <div>
        <label htmlFor="report-description" className="mb-1.5 block text-xs font-medium text-slate-300">
          Public Description *
        </label>
        <textarea
          id="report-description"
          required
          minLength={10}
          rows={3}
          value={values.description}
          onChange={(e) => onChange('description', e.target.value)}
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
          <label htmlFor="report-private-details" className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
            <Lock className="h-4 w-4 text-cyan-300" />
            Private Identifying Details (Required • Never Shown Publicly)
          </label>
          <p className="mt-1 text-xs text-slate-400">
            Enter hidden details only the real owner would know (e.g., scratch on the bottom corner,
            sticker inside pocket, contents, lock screen description). Used strictly by our Ownership
            Verification Agent.
          </p>
          <textarea
            id="report-private-details"
            required
            minLength={5}
            rows={3}
            value={values.privateDetails}
            onChange={(e) => onChange('privateDetails', e.target.value)}
            placeholder="e.g., Small lightning bolt sticker under the case lid and a frayed USB-C cable inside the zipper pouch."
            className="mt-3 w-full rounded-xl border border-cyan-500/30 bg-[#050816]/90 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
      )}

      <div>
        <label htmlFor="report-image-upload" className="mb-1.5 block text-xs font-medium text-slate-300">
          Upload Image *
        </label>
        <label
          htmlFor="report-image-upload"
          className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-[#050816]/60 p-6 transition hover:border-violet-500/50"
        >
          {values.previewUrl ? (
            <div className="flex flex-col items-center gap-3">
              <img
                src={values.previewUrl}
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
            id="report-image-upload"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={onFileChange}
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
  );
}
