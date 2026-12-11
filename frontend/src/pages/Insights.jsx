import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../api/client';

const Insights = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    api.get('/api/insights/weekly')
      .then((res) => {
        setInsights(res.data.data);
      })
      .catch((err) => {
        toast.error('Failed to load insights');
      })
      .finally(() => setLoading(false));
  }, [user]);

  if (!insights) {
    return (
      <div className="glass card-pad">
        <h3 className="font-display text-lg font-semibold uppercase tracking-wide text-body">Weekly Insights</h3>
        <p className="text-[11px] text-muted mt-2">
          Generate your personalized weekly report
        </p>
        <button
          onClick={() => window.location.reload()}
          className="btn-gold !py-2.5 !text-[11px]"
        >
          Generate Insights
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Workout Insights Section */}
      {insights.workoutInsights.map((section, i) => (
        <div key={i} className="glass card-pad p-4 mb-4">
          <h4 className="font-display text-sm font-semibold uppercase tracking-wider text-gold mb-3">{section.title}</h4>
          <p className="text-body">{section.text}</p>
        </div>
      ))}

      {/* Nutrition Insights Section */}
      {insights.nutritionInsights.map((section, i) => (
        <div key={i} className="glass card-pad p-4 mb-4">
          <h4 className="font-display text-sm font-semibold uppercase tracking-wider text-gold mb-3">{section.title}</h4>
          <p className="text-body">{section.text}</p>
        </div>
      ))}

      {/* Progress Insights Section */}
      {insights.progressInsights.map((section, i) => (
        <div key={i} className="glass card-pad p-4 mb-4">
          <h4 className="font-display text-sm font-semibold uppercase tracking-wider text-gold mb-3">{section.title}</h4>
          <p className="text-body">{section.text}</p>
        </div>
      ))}

      {/* Recommendations Section */}
      {insights.recommendations.length > 0 && (
        <div className="glass card-pad p-4 border-t border-line/15 pt-4">
          <h4 className="font-display text-sm font-semibold uppercase tracking-wider text-gold mb-3">
            💡 Recommendations
          </h4>
          <ul className="list-disc list-inside text-body/90 space-y-2">
            {insights.recommendations.map((rec, i) => (
              <li key={i} className="mb-1">
                <span className="font-medium text-gold">{rec}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default Insights;
