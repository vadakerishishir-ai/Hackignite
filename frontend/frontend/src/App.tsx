import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MailMindProvider, useMailMind } from './context/MailMindContext';
import { AppShell } from './components/layout/AppShell';
import { ToastContainer } from './components/ui/ToastContainer';
import { TicketDetailDrawer } from './components/ticket/TicketDetailDrawer';
import { AssistantDrawer } from './components/assistant/AssistantDrawer';
import { AuthPage } from './pages/AuthPage';
import { OverviewPage } from './pages/OverviewPage';
import { InboxPage } from './pages/InboxPage';
import { TriagePage } from './pages/TriagePage';
import { ActionBoardPage } from './pages/ActionBoardPage';
import { IncidentsPage } from './pages/IncidentsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { TeamPage } from './pages/TeamPage';
import { ResolvedPage } from './pages/ResolvedPage';
import { SettingsPage } from './pages/SettingsPage';
import { HelpPage } from './pages/HelpPage';

const AppRoutes: React.FC = () => {
  const { currentUser } = useMailMind();

  if (!currentUser) {
    return (
      <Routes>
        <Route path="/register" element={<AuthPage initialMode="register" />} />
        <Route path="*" element={<AuthPage initialMode="login" />} />
      </Routes>
    );
  }

  return (
    <>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/overview" element={<OverviewPage />} />
          <Route path="/inbox" element={<InboxPage />} />
          <Route path="/triage" element={<TriagePage />} />
          <Route path="/board" element={<ActionBoardPage />} />
          <Route path="/incidents" element={<IncidentsPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/team" element={<TeamPage />} />
          <Route path="/resolved" element={<ResolvedPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/help" element={<HelpPage />} />
          <Route path="*" element={<Navigate to="/overview" replace />} />
        </Route>
      </Routes>
      <TicketDetailDrawer />
      <AssistantDrawer />
    </>
  );
};

import { ErrorBoundary } from './components/ui/ErrorBoundary';

export function App() {
  return (
    <ErrorBoundary>
      <MailMindProvider>
        <BrowserRouter>
          <AppRoutes />
          <ToastContainer />
        </BrowserRouter>
      </MailMindProvider>
    </ErrorBoundary>
  );
}

export default App;
