// Consistent, dependency-free outline icons. Always paired with visible text.
const paths={
 person:<><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/></>,
 back:<path d="M21 12H4m6-6-6 6 6 6"/>,
 menu:<path d="M3 6h18M3 12h18M3 18h18"/>,
 close:<path d="m6 6 12 12M6 18 18 6"/>,
 plus:<path d="M5 12h14M12 5v14"/>,

 leaf:<><path d="M20 4c-9 0-15 4-15 11a5 5 0 0 0 5 5c7 0 10-8 10-16Z"/><path d="M3 21 15 9"/></>,
 cleanup:<><path d="m14 3 7 7-3 3-7-7M12 7l-8 8 5 5 8-8M4 15l-2 5 5 2 2-2"/></>,
 tree:<><path d="m12 3 5 6h-3l5 6h-5l5 4H5l5-4H5l5-6H7l5-6ZM12 19v3"/></>,
 recycle:<><path d="m7 7 3-4a2 2 0 0 1 3 0l3 5M12 8h4V4M19 11l3 5a2 2 0 0 1-2 3h-6M17 15l-3 4 3 3M9 19H4a2 2 0 0 1-2-3l3-5M1 12l4-1 2 4"/></>,
 users:<><circle cx="9" cy="7" r="3"/><path d="M2 21v-3a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v3M16 4a3 3 0 0 1 0 6m2 4a5 5 0 0 1 4 5v2"/></>,
 shield:<><path d="m12 3 8 3v6c0 5-5 8-8 10-3-2-8-5-8-10V6l8-3Z"/><path d="m8 12 3 3 5-6"/></>,
 calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-12 5h6"/></>,
 pin:<><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
 arrow:<path d="M4 12h15m-6-6 6 6-6 6"/>,
 check:<path d="m5 12 4 4L19 6"/>,
 grid:<><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
 clock:<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/></>,
 award:<><circle cx="12" cy="8" r="5"/><path d="m8 12-2 9 6-3 6 3-2-9"/></>,
 file:<><path d="M5 3h9l5 5v13H5V3Zm9 0v6h5M8 13h8m-8 4h8"/></>,
 refresh:<><path d="M20 8a8 8 0 1 0 0 8M20 3v5h-5"/></>,
 download:<><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></>,
 search:<><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></>,
};
export default function Icon({name,size=22,className=''}){return <svg className={'ui-icon '+className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name]||paths.leaf}</svg>}
