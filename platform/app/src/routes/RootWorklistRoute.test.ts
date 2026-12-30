import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import RootWorklistRoute from './RootWorklistRoute';

let mockConfiguredLanding: string | undefined = '/dashboard';
jest.mock('@state', () => ({ useAppConfig: () => [{ defaultLoginRedirectPath: mockConfiguredLanding }] }), { virtual: true });
jest.mock('./DataSourceWrapper', () => () => require('react').createElement('div', null, 'Study list'));

function renderRoute(path) {
  return render(React.createElement(MemoryRouter, { initialEntries: [path] },
    React.createElement(Routes, null,
      React.createElement(Route, { path: '/', element: React.createElement(RootWorklistRoute, {} as any) }),
      React.createElement(Route, { path: '/dashboard', element: React.createElement('div', null, 'Dashboard landing') })
    )));
}

afterEach(() => { mockConfiguredLanding = '/dashboard'; });

it('redirects the signed-in root route to the configured dashboard', () => {
  renderRoute('/');
  expect(screen.getByText('Dashboard landing')).toBeTruthy();
  expect(screen.queryByText('Study list')).toBeNull();
});

it('preserves study-list links containing search parameters', () => {
  renderRoute('/?patientName=DOE');
  expect(screen.getByText('Study list')).toBeTruthy();
});

it('leaves the study list as the default when no landing page is configured', () => {
  mockConfiguredLanding = undefined;
  renderRoute('/');
  expect(screen.getByText('Study list')).toBeTruthy();
});

