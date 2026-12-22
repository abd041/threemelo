'use client';
import {Component} from 'react';
import Studio from './room/Studio.jsx';

class RoomBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = {error: null};
  }
  static getDerivedStateFromError(error) {
    return {error};
  }
  render() {
    if (this.state.error) return <p className="rp-fallback" role="alert">The room planner hit an unexpected error. Saved projects remain in this browser. Reload the page to try again.</p>;
    return this.props.children;
  }
}

export default function RoomPlanner() {
  return <RoomBoundary><Studio/></RoomBoundary>;
}
