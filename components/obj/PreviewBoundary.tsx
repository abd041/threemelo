'use client';
import {Component} from 'react';
import type {ReactNode} from 'react';
// A missing rendering chunk or GPU failure must never remove the conversion UI.
export default class PreviewBoundary extends Component<{children:ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?<div className="oc-empty" role="status"><strong>Preview could not be loaded</strong><p>Text statistics and STL conversion remain available. Reload the page if you want to retry the 3D preview.</p></div>:this.props.children;}
}
