import React from 'react';
import { StickyNoteView } from './views/StickyNoteView';
import { QuickPanelView } from './views/QuickPanelView';
import { DashboardView } from './views/DashboardView';

export const App: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view') || 'dashboard';
  const id = params.get('id') || '';
  const tab = params.get('tab') || 'dashboard';

  if (view === 'note' && id) {
    return <StickyNoteView noteId={id} />;
  }

  if (view === 'quick') {
    return <QuickPanelView />;
  }

  return <DashboardView initialTab={tab} />;
};

export default App;
