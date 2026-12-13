'use client';
export default function ExampleButton({ index }: {
    index: number;
}) { return <button onClick={() => window.dispatchEvent(new CustomEvent('box-example', { detail: index }))}>Customize this mockup</button>; }
