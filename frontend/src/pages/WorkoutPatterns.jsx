import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../api/client';

const WorkoutPatterns = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [patterns, setPatterns] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    api.get('/api/insights/patterns?days=30')
      .then((res) => {
        setPatterns(res.data.data);
      })
      .catch((err) => {
        toast.error('Failed to load patterns');
      })
      .finally(() => setLoading(false));
  }, [user]);

  if (!patterns) {
    return (
      <div className="glass card-pad">
        <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Workout Patterns</h3>
        <p className="text-[11px] text-muted mt-2">
          Analyzing your training habits over the last 30 days
        </p>
        <button
          onClick={() => window.location.reload()}
          className="btn-gold !py-2.5 !text-[11px]"
        >
          Refresh Analysis
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {patterns.patterns.map((pattern, i) => (
        <div key={i} className="glass card-pad p-4 border-left-4 border-gold">
          <h4 className="font-display text-sm font-semibold uppercase tracking-wider text-gold mb-2">
            {pattern.title}
          </h4>
          <p className="text-body">{pattern.text}</p>
        </div>
      ))}

      {patterns.summary && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="font-semibold text-gold">{patterns.summary.totalWorkouts} workouts</p>
            <p className="text-xs text-muted">in the analyzed period</p>
          </div>
          <div>
            <p className="font-semibold text-gold">{patterns.summary.consistency} consistency</p>
            <p className="text-xs text-muted">pattern</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default WorkoutPatterns;
