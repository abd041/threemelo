'use client';
import { Component } from 'react';
import type { ReactNode } from 'react';
export default class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p role="status">Preview could not load. Conversion and download remain available.</p>
    ) : (
      this.props.children
    );
  }
}
