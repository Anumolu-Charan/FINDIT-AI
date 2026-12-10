import { ChangeEvent, FormEvent, useCallback, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ReportFormValues, ReportItemForm } from '../components/report/ReportItemForm';
import { PipelineResponse, ReportSuccessCard } from '../components/report/ReportSuccessCard';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { uploadItemImage } from '../lib/supabase';

function createInitialValues(): ReportFormValues {
  return {
    itemName: '',
    category: 'Electronics',
    description: '',
    color: '',
    brand: '',
    location: '',
    latitude: null,
    longitude: null,
    eventDate: new Date().toISOString().slice(0, 10),
    approximateTime: '',
    privateDetails: '',
    previewUrl: null,
  };
}

export function ReportItemPage({ mode }: { mode: 'lost' | 'found' }) {
  const { user } = useAuth();
  const isFound = mode === 'found';

  const [values, setValues] = useState<ReportFormValues>(createInitialValues);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PipelineResponse | null>(null);

  const handleFieldChange = useCallback(
    <K extends keyof ReportFormValues>(field: K, value: ReportFormValues[K]) => {
      setValues((prev) => ({ ...prev, [field]: value }));
    },
    []
  );

  const handleFileChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setValues((prev) => ({ ...prev, previewUrl: URL.createObjectURL(file) }));
  }, []);

  const handleReset = useCallback(() => {
    setResult(null);
    setImageFile(null);
    setError(null);
    setValues(createInitialValues());
  }, []);

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      if (!user) return;
      setError(null);
      setResult(null);

      if (!imageFile) {
        setError('Please upload an image of the item so Item Detective AI can inspect it.');
        return;
      }
      if (isFound && values.privateDetails.trim().length < 5) {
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
            item_name: values.itemName.trim(),
            category: values.category,
            description: values.description.trim(),
            color: values.color.trim(),
            brand: values.brand.trim() || null,
            location: values.location.trim(),
            latitude: values.latitude,
            longitude: values.longitude,
            event_date: values.eventDate,
            approximate_time: values.approximateTime.trim() || null,
            image_url: uploaded.publicUrl,
            image_path: uploaded.path,
            private_details: isFound ? values.privateDetails.trim() : null,
          }),
        });

        setResult(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to submit report.');
      } finally {
        setSubmitting(false);
      }
    },
    [imageFile, isFound, mode, user, values]
  );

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
        <ReportSuccessCard isFound={isFound} result={result} onReset={handleReset} />
      ) : (
        <ReportItemForm
          isFound={isFound}
          values={values}
          submitting={submitting}
          error={error}
          onChange={handleFieldChange}
          onFileChange={handleFileChange}
          onSubmit={handleSubmit}
        />
      )}
    </AppShell>
  );
}
