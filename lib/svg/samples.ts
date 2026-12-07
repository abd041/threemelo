const svg=(body:string,box='0 0 100 60')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>`;
export const samples = [
  {name:'Geometric block',svg:svg('<rect x="0" y="0" width="100" height="60"/>')},
  {name:'Outline logo',svg:svg('<path fill-rule="evenodd" d="M50 0 100 50 50 100 0 50Z M50 25 25 50 50 75 75 50Z"/>','0 0 100 100')},
  {name:'Keychain',svg:svg('<path fill-rule="evenodd" d="M10 0H90Q100 0 100 10V50Q100 60 90 60H10Q0 60 0 50V10Q0 0 10 0Z M10 30a6 6 0 1 0 12 0a6 6 0 1 0-12 0Z"/>')},
  {name:'Decorative star',svg:svg('<path d="M50 0 61 35 98 35 68 57 79 93 50 71 21 93 32 57 2 35 39 35Z"/>','0 0 100 100')},
  {name:'Multiple holes',svg:svg('<path fill-rule="evenodd" d="M0 0H100V60H0Z M10 10H30V50H10Z M40 10H60V50H40Z M70 10H90V50H70Z"/>')},
  {name:'Overlapping shapes',svg:svg('<rect width="70" height="40"/><rect x="30" y="20" width="70" height="40"/>')},
  {name:'Rounded badge',svg:svg('<rect width="100" height="60" rx="18"/>')},
  {name:'Separate components',svg:svg('<circle cx="18" cy="30" r="18"/><polygon points="48,12 78,12 100,48 48,48"/>')},
];
