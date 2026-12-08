/**
 * MauDoku Cat Face Catalog
 * Provides 12 distinct, self-contained inline SVG cat faces with zero static element IDs
 * so multiple cats on the same board never collide in the DOM.
 */
(function (root) {
  'use strict';

  const CAT_FACES = [
    {
      id: 'cocoa',
      name: 'Cocoa',
      svg:
        '<svg class="mark-cat" viewBox="0 0 100 100" data-cat-face="cocoa" aria-label="Cocoa cat">' +
        '<path d="M18 44 L14 13 L42 29 Z" fill="#3D2C2E" stroke="#3D2C2E" stroke-width="5" stroke-linejoin="round"/>' +
        '<path d="M82 44 L86 13 L58 29 Z" fill="#3D2C2E" stroke="#3D2C2E" stroke-width="5" stroke-linejoin="round"/>' +
        '<path d="M22 38 L20 21 L37 31 Z" fill="#F4A29E"/>' +
        '<path d="M78 38 L80 21 L63 31 Z" fill="#F4A29E"/>' +
        '<ellipse cx="50" cy="56" rx="37" ry="31" fill="#3D2C2E"/>' +
        '<ellipse cx="27" cy="62" rx="6" ry="3.5" fill="#F4A29E" opacity="0.7"/>' +
        '<ellipse cx="73" cy="62" rx="6" ry="3.5" fill="#F4A29E" opacity="0.7"/>' +
        '<circle cx="35" cy="52" r="5" fill="#FFFBF5"/>' +
        '<circle cx="65" cy="52" r="5" fill="#FFFBF5"/>' +
        '<circle cx="36.5" cy="50.5" r="2" fill="#3D2C2E"/>' +
        '<circle cx="66.5" cy="50.5" r="2" fill="#3D2C2E"/>' +
        '<polygon points="46,59 54,59 50,63" fill="#F4A29E"/>' +
        '<path d="M43 66 Q50 72 50 63 Q50 72 57 66" fill="none" stroke="#FFFBF5" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M10 56 L22 58 M10 64 L22 63 M90 56 L78 58 M90 64 L78 63" stroke="#FFFBF5" stroke-width="2" stroke-linecap="round" opacity="0.75"/>' +
        '</svg>',
    },
    {
      id: 'ginger-tabby',
      name: 'Ginger Tabby',
      svg:
        '<svg class="mark-cat" viewBox="0 0 100 100" data-cat-face="ginger-tabby" aria-label="Ginger Tabby cat">' +
        '<path d="M17 44 L15 12 L42 29 Z" fill="#F08A3C" stroke="#3D2C2E" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M83 44 L85 12 L58 29 Z" fill="#F08A3C" stroke="#3D2C2E" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M21 37 L20 20 L36 30 Z" fill="#FAD2B4"/>' +
        '<path d="M79 37 L80 20 L64 30 Z" fill="#FAD2B4"/>' +
        '<ellipse cx="50" cy="56" rx="36" ry="30" fill="#F08A3C" stroke="#3D2C2E" stroke-width="3.5"/>' +
        '<path d="M41 32 L45 41 L50 34 L55 41 L59 32" fill="none" stroke="#B85318" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M17 52 L26 53 M16 59 L25 58 M83 52 L74 53 M84 59 L75 58" stroke="#B85318" stroke-width="3" stroke-linecap="round"/>' +
        '<ellipse cx="50" cy="65" rx="15" ry="11" fill="#FFF3E0"/>' +
        '<ellipse cx="36" cy="51" rx="5.2" ry="5.6" fill="#6AA84F" stroke="#3D2C2E" stroke-width="2"/>' +
        '<ellipse cx="64" cy="51" rx="5.2" ry="5.6" fill="#6AA84F" stroke="#3D2C2E" stroke-width="2"/>' +
        '<ellipse cx="36" cy="51" rx="1.8" ry="3.4" fill="#3D2C2E"/>' +
        '<ellipse cx="64" cy="51" rx="1.8" ry="3.4" fill="#3D2C2E"/>' +
        '<circle cx="34.5" cy="49" r="1.2" fill="#FFFBF5"/>' +
        '<circle cx="62.5" cy="49" r="1.2" fill="#FFFBF5"/>' +
        '<polygon points="46,59 54,59 50,64" fill="#E87A70"/>' +
        '<path d="M43 67 Q50 72 50 64 Q50 72 57 67" fill="none" stroke="#3D2C2E" stroke-width="2.6" stroke-linecap="round"/>' +
        '</svg>',
    },
    {
      id: 'tuxedo',
      name: 'Tuxedo',
      svg:
        '<svg class="mark-cat" viewBox="0 0 100 100" data-cat-face="tuxedo" aria-label="Tuxedo cat">' +
        '<path d="M18 44 L13 11 L43 29 Z" fill="#2B2528" stroke="#2B2528" stroke-width="4" stroke-linejoin="round"/>' +
        '<path d="M82 44 L87 11 L57 29 Z" fill="#2B2528" stroke="#2B2528" stroke-width="4" stroke-linejoin="round"/>' +
        '<path d="M22 37 L19 19 L36 30 Z" fill="#E8A5AE"/>' +
        '<path d="M78 37 L81 19 L64 30 Z" fill="#E8A5AE"/>' +
        '<ellipse cx="50" cy="55" rx="36" ry="30" fill="#2B2528"/>' +
        '<path d="M23 64 Q36 52 50 56 Q64 52 77 64 Q72 85 50 85 Q28 85 23 64 Z" fill="#FFFBF5"/>' +
        '<circle cx="36" cy="49" r="5.3" fill="#7ED39B"/>' +
        '<circle cx="64" cy="49" r="5.3" fill="#7ED39B"/>' +
        '<circle cx="36.5" cy="49" r="2.4" fill="#2B2528"/>' +
        '<circle cx="64.5" cy="49" r="2.4" fill="#2B2528"/>' +
        '<circle cx="34.8" cy="47.2" r="1.3" fill="#FFFBF5"/>' +
        '<circle cx="62.8" cy="47.2" r="1.3" fill="#FFFBF5"/>' +
        '<polygon points="46,58 54,58 50,62" fill="#F2949C"/>' +
        '<path d="M43 66 Q50 71 50 62 Q50 71 57 66" fill="none" stroke="#2B2528" stroke-width="2.5" stroke-linecap="round"/>' +
        '<polygon points="39,81 50,86 39,91" fill="#E05A5A"/>' +
        '<polygon points="61,81 50,86 61,91" fill="#E05A5A"/>' +
        '<circle cx="50" cy="86" r="3" fill="#C93B3B"/>' +
        '</svg>',
    },
    {
      id: 'siamese',
      name: 'Siamese',
      svg:
        '<svg class="mark-cat" viewBox="0 0 100 100" data-cat-face="siamese" aria-label="Siamese cat">' +
        '<path d="M18 45 L11 11 L43 28 Z" fill="#5A3E36" stroke="#3D2C2E" stroke-width="3.2" stroke-linejoin="round"/>' +
        '<path d="M82 45 L89 11 L57 28 Z" fill="#5A3E36" stroke="#3D2C2E" stroke-width="3.2" stroke-linejoin="round"/>' +
        '<ellipse cx="50" cy="56" rx="35" ry="30" fill="#F6E8D5" stroke="#3D2C2E" stroke-width="3.2"/>' +
        '<ellipse cx="50" cy="57" rx="23" ry="17" fill="#5D4037"/>' +
        '<ellipse cx="37" cy="53" rx="5.5" ry="4.4" transform="rotate(-10 37 53)" fill="#7EC8F8"/>' +
        '<ellipse cx="63" cy="53" rx="5.5" ry="4.4" transform="rotate(10 63 53)" fill="#7EC8F8"/>' +
        '<circle cx="37.5" cy="53" r="2.2" fill="#1E3F66"/>' +
        '<circle cx="62.5" cy="53" r="2.2" fill="#1E3F66"/>' +
        '<circle cx="36" cy="51.4" r="1.1" fill="#FFFFFF"/>' +
        '<circle cx="61" cy="51.4" r="1.1" fill="#FFFFFF"/>' +
        '<polygon points="46,60 54,60 50,64" fill="#3D2C2E"/>' +
        '<path d="M44 67 Q50 71 50 64 Q50 71 56 67" fill="none" stroke="#F6E8D5" stroke-width="2.3" stroke-linecap="round"/>' +
        '<path d="M10 56 L24 58 M10 63 L24 62 M90 56 L76 58 M90 63 L76 62" stroke="#5A3E36" stroke-width="2" stroke-linecap="round"/>' +
        '</svg>',
    },
    {
      id: 'calico',
      name: 'Calico',
      svg:
        '<svg class="mark-cat" viewBox="0 0 100 100" data-cat-face="calico" aria-label="Calico cat">' +
        '<path d="M18 44 L15 13 L42 29 Z" fill="#EE8C45" stroke="#3D2C2E" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M82 44 L85 13 L58 29 Z" fill="#463532" stroke="#3D2C2E" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<ellipse cx="50" cy="56" rx="36" ry="30" fill="#FFFDF7" stroke="#3D2C2E" stroke-width="3.5"/>' +
        '<path d="M17 47 Q28 28 45 34 Q42 52 24 57 Q15 54 17 47 Z" fill="#EE8C45"/>' +
        '<path d="M58 31 Q77 31 83 49 Q73 57 62 49 Q55 40 58 31 Z" fill="#463532"/>' +
        '<circle cx="36" cy="52" r="4.8" fill="#F2B143" stroke="#3D2C2E" stroke-width="1.8"/>' +
        '<circle cx="64" cy="52" r="4.8" fill="#F2B143" stroke="#3D2C2E" stroke-width="1.8"/>' +
        '<circle cx="36.5" cy="52" r="2.1" fill="#3D2C2E"/>' +
        '<circle cx="64.5" cy="52" r="2.1" fill="#3D2C2E"/>' +
        '<circle cx="35" cy="50.3" r="1.1" fill="#FFFDF7"/>' +
        '<circle cx="63" cy="50.3" r="1.1" fill="#FFFDF7"/>' +
        '<ellipse cx="73" cy="64" rx="5.5" ry="3.2" fill="#F4A29E" opacity="0.75"/>' +
        '<polygon points="46,60 54,60 50,64" fill="#F4A29E"/>' +
        '<path d="M43 67 Q50 73 50 64 Q50 73 57 67" fill="none" stroke="#3D2C2E" stroke-width="2.6" stroke-linecap="round"/>' +
        '</svg>',
    },
    {
      id: 'misty-grey',
      name: 'Misty Grey',
      svg:
        '<svg class="mark-cat" viewBox="0 0 100 100" data-cat-face="misty-grey" aria-label="Misty Grey cat">' +
        '<path d="M15 49 Q13 24 34 30 L27 42 Z" fill="#8C99AE" stroke="#3D2C2E" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M85 49 Q87 24 66 30 L73 42 Z" fill="#8C99AE" stroke="#3D2C2E" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<ellipse cx="50" cy="56" rx="37" ry="30" fill="#9AA6BA" stroke="#3D2C2E" stroke-width="3.5"/>' +
        '<ellipse cx="42" cy="65" rx="9" ry="7" fill="#EAEFF5"/>' +
        '<ellipse cx="58" cy="65" rx="9" ry="7" fill="#EAEFF5"/>' +
        '<circle cx="35" cy="51" r="6.2" fill="#F8C65B" stroke="#3D2C2E" stroke-width="2"/>' +
        '<circle cx="65" cy="51" r="6.2" fill="#F8C65B" stroke="#3D2C2E" stroke-width="2"/>' +
        '<circle cx="35.5" cy="51" r="3" fill="#3D2C2E"/>' +
        '<circle cx="65.5" cy="51" r="3" fill="#3D2C2E"/>' +
        '<circle cx="33.5" cy="49" r="1.6" fill="#FFFFFF"/>' +
        '<circle cx="63.5" cy="49" r="1.6" fill="#FFFFFF"/>' +
        '<polygon points="46,59 54,59 50,63" fill="#F29EA6"/>' +
        '<path d="M43 66 Q47 71 50 64 Q53 71 57 66" fill="none" stroke="#3D2C2E" stroke-width="2.5" stroke-linecap="round"/>' +
        '<path d="M12 58 L25 60 M12 65 L25 64 M88 58 L75 60 M88 65 L75 64" stroke="#3D2C2E" stroke-width="2" stroke-linecap="round" opacity="0.6"/>' +
        '</svg>',
    },
    {
      id: 'cream-puff',
      name: 'Cream Puff',
      svg:
        '<svg class="mark-cat" viewBox="0 0 100 100" data-cat-face="cream-puff" aria-label="Cream Puff cat">' +
        '<path d="M19 42 L18 14 L42 29 Z" fill="#FCE4A6" stroke="#3D2C2E" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M81 42 L82 14 L58 29 Z" fill="#FCE4A6" stroke="#3D2C2E" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M23 36 L22 21 L36 30 Z" fill="#F7B2AC"/>' +
        '<path d="M77 36 L78 21 L64 30 Z" fill="#F7B2AC"/>' +
        '<path d="M14 55 Q10 47 18 42 Q26 26 50 26 Q74 26 82 42 Q90 47 86 55 Q91 63 82 69 Q75 86 50 86 Q25 86 18 69 Q9 63 14 55 Z" fill="#FCE4A6" stroke="#3D2C2E" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M28 53 Q35 44 42 53" fill="none" stroke="#3D2C2E" stroke-width="3.4" stroke-linecap="round"/>' +
        '<path d="M58 53 Q65 44 72 53" fill="none" stroke="#3D2C2E" stroke-width="3.4" stroke-linecap="round"/>' +
        '<ellipse cx="26" cy="61" rx="6.5" ry="3.8" fill="#F4979C" opacity="0.7"/>' +
        '<ellipse cx="74" cy="61" rx="6.5" ry="3.8" fill="#F4979C" opacity="0.7"/>' +
        '<polygon points="46,58 54,58 50,62" fill="#EE8388"/>' +
        '<path d="M44 65 Q50 75 56 65 Z" fill="#F4979C" stroke="#3D2C2E" stroke-width="2.2" stroke-linejoin="round"/>' +
        '</svg>',
    },
    {
      id: 'void-gold',
      name: 'Midnight Gold',
      svg:
        '<svg class="mark-cat" viewBox="0 0 100 100" data-cat-face="void-gold" aria-label="Midnight Gold cat">' +
        '<path d="M17 46 L11 9 L43 28 Z" fill="#231F2E" stroke="#231F2E" stroke-width="4" stroke-linejoin="round"/>' +
        '<path d="M83 46 L89 9 L57 28 Z" fill="#231F2E" stroke="#231F2E" stroke-width="4" stroke-linejoin="round"/>' +
        '<path d="M21 38 L18 18 L36 30 Z" fill="#7D6898"/>' +
        '<path d="M79 38 L82 18 L64 30 Z" fill="#7D6898"/>' +
        '<ellipse cx="50" cy="56" rx="36" ry="30" fill="#231F2E"/>' +
        '<ellipse cx="35" cy="52" rx="6" ry="5.5" fill="#FFD15C"/>' +
        '<ellipse cx="65" cy="52" rx="6" ry="5.5" fill="#FFD15C"/>' +
        '<ellipse cx="35" cy="52" rx="1.7" ry="4.3" fill="#231F2E"/>' +
        '<ellipse cx="65" cy="52" rx="1.7" ry="4.3" fill="#231F2E"/>' +
        '<circle cx="33" cy="49.5" r="1.2" fill="#FFFDF5"/>' +
        '<circle cx="63" cy="49.5" r="1.2" fill="#FFFDF5"/>' +
        '<polygon points="47,61 53,61 50,64" fill="#9D87BA"/>' +
        '<path d="M44 68 Q50 72 50 64 Q50 72 56 68" fill="none" stroke="#DFD4EC" stroke-width="2.4" stroke-linecap="round"/>' +
        '<path d="M73 39 L75 43 L79 45 L75 47 L73 51 L71 47 L67 45 L71 43 Z" fill="#FFD15C"/>' +
        '</svg>',
    },
    {
      id: 'cow-wink',
      name: 'Cow Wink',
      svg:
        '<svg class="mark-cat" viewBox="0 0 100 100" data-cat-face="cow-wink" aria-label="Cow Wink cat">' +
        '<path d="M18 44 L15 13 L42 29 Z" fill="#2E2A2B" stroke="#3D2C2E" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M82 44 L85 13 L58 29 Z" fill="#FAF6F0" stroke="#3D2C2E" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M78 37 L80 20 L64 30 Z" fill="#F4A29E"/>' +
        '<ellipse cx="50" cy="56" rx="36" ry="30" fill="#FAF6F0" stroke="#3D2C2E" stroke-width="3.5"/>' +
        '<path d="M18 46 Q29 29 47 33 Q42 46 27 50 Q19 52 18 46 Z" fill="#2E2A2B"/>' +
        '<ellipse cx="73" cy="67" rx="8" ry="6" fill="#2E2A2B"/>' +
        '<circle cx="36" cy="51" r="4.8" fill="#5D4037"/>' +
        '<circle cx="34.5" cy="49.5" r="1.7" fill="#FFFFFF"/>' +
        '<path d="M58 47 L68 51 L58 55" fill="none" stroke="#3D2C2E" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<ellipse cx="27" cy="62" rx="5.5" ry="3.2" fill="#F4A29E" opacity="0.7"/>' +
        '<polygon points="46,59 54,59 50,63" fill="#F4A29E"/>' +
        '<path d="M43 66 Q50 72 50 63 Q50 72 57 66" fill="none" stroke="#3D2C2E" stroke-width="2.6" stroke-linecap="round"/>' +
        '</svg>',
    },
    {
      id: 'tortie',
      name: 'Tortie',
      svg:
        '<svg class="mark-cat" viewBox="0 0 100 100" data-cat-face="tortie" aria-label="Tortie cat">' +
        '<path d="M18 44 L14 13 L42 29 Z" fill="#633D24" stroke="#3D2C2E" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M82 44 L86 13 L58 29 Z" fill="#D4843E" stroke="#3D2C2E" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<ellipse cx="50" cy="56" rx="36" ry="30" fill="#633D24" stroke="#3D2C2E" stroke-width="3.5"/>' +
        '<ellipse cx="32" cy="41" rx="10" ry="7" fill="#D4843E"/>' +
        '<ellipse cx="69" cy="61" rx="9" ry="7" fill="#EBB863"/>' +
        '<ellipse cx="36" cy="67" rx="8" ry="5" fill="#B56530"/>' +
        '<circle cx="53" cy="36" r="4.5" fill="#EBB863"/>' +
        '<circle cx="36" cy="52" r="5" fill="#82D19C" stroke="#3D2C2E" stroke-width="1.8"/>' +
        '<circle cx="64" cy="52" r="5" fill="#82D19C" stroke="#3D2C2E" stroke-width="1.8"/>' +
        '<circle cx="36" cy="52" r="2.2" fill="#3D2C2E"/>' +
        '<circle cx="64" cy="52" r="2.2" fill="#3D2C2E"/>' +
        '<circle cx="34.5" cy="50.3" r="1.2" fill="#FFFFFF"/>' +
        '<circle cx="62.5" cy="50.3" r="1.2" fill="#FFFFFF"/>' +
        '<polygon points="46,60 54,60 50,64" fill="#3D2C2E"/>' +
        '<path d="M43 67 Q50 72 50 64 Q50 72 57 67" fill="none" stroke="#F8E2C4" stroke-width="2.5" stroke-linecap="round"/>' +
        '</svg>',
    },
    {
      id: 'lilac',
      name: 'Lilac Lynx',
      svg:
        '<svg class="mark-cat" viewBox="0 0 100 100" data-cat-face="lilac" aria-label="Lilac Lynx cat">' +
        '<path d="M18 44 L12 10 L42 29 Z" fill="#C9B7DB" stroke="#3D2C2E" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M82 44 L88 10 L58 29 Z" fill="#C9B7DB" stroke="#3D2C2E" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M12 10 L9 4 M12 10 L16 5 M88 10 L91 4 M88 10 L84 5" stroke="#3D2C2E" stroke-width="2.4" stroke-linecap="round"/>' +
        '<path d="M22 37 L19 19 L36 30 Z" fill="#9D85BA"/>' +
        '<path d="M78 37 L81 19 L64 30 Z" fill="#9D85BA"/>' +
        '<ellipse cx="50" cy="56" rx="36" ry="30" fill="#C9B7DB" stroke="#3D2C2E" stroke-width="3.5"/>' +
        '<ellipse cx="50" cy="64" rx="14" ry="10" fill="#F4EFFA"/>' +
        '<path d="M29 52 Q36 58 43 52" fill="none" stroke="#3D2C2E" stroke-width="3.2" stroke-linecap="round"/>' +
        '<path d="M57 52 Q64 58 71 52" fill="none" stroke="#3D2C2E" stroke-width="3.2" stroke-linecap="round"/>' +
        '<ellipse cx="26" cy="60" rx="5" ry="3" fill="#E89CB4" opacity="0.65"/>' +
        '<ellipse cx="74" cy="60" rx="5" ry="3" fill="#E89CB4" opacity="0.65"/>' +
        '<polygon points="46,59 54,59 50,63" fill="#D988A6"/>' +
        '<path d="M44 66 Q50 70 50 63 Q50 70 56 66" fill="none" stroke="#3D2C2E" stroke-width="2.4" stroke-linecap="round"/>' +
        '<path d="M11 56 L23 58 M11 63 L23 62 M89 56 L77 58 M89 63 L77 62" stroke="#6E5A82" stroke-width="2" stroke-linecap="round"/>' +
        '</svg>',
    },
    {
      id: 'mocha-blaze',
      name: 'Mocha Blaze',
      svg:
        '<svg class="mark-cat" viewBox="0 0 100 100" data-cat-face="mocha-blaze" aria-label="Mocha Blaze cat">' +
        '<path d="M18 44 L14 13 L42 29 Z" fill="#9D6A4E" stroke="#3D2C2E" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M82 44 L86 13 L58 29 Z" fill="#9D6A4E" stroke="#3D2C2E" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M22 37 L20 20 L36 30 Z" fill="#F2B8B0"/>' +
        '<path d="M78 37 L80 20 L64 30 Z" fill="#F2B8B0"/>' +
        '<ellipse cx="50" cy="55" rx="36" ry="30" fill="#9D6A4E" stroke="#3D2C2E" stroke-width="3.5"/>' +
        '<path d="M50 28 L56 51 Q66 57 63 71 Q50 78 37 71 Q34 57 44 51 Z" fill="#FFF4E4"/>' +
        '<circle cx="35" cy="51" r="5" fill="#70B8F0" stroke="#3D2C2E" stroke-width="1.8"/>' +
        '<circle cx="65" cy="51" r="5" fill="#F2B649" stroke="#3D2C2E" stroke-width="1.8"/>' +
        '<circle cx="35" cy="51" r="2.2" fill="#3D2C2E"/>' +
        '<circle cx="65" cy="51" r="2.2" fill="#3D2C2E"/>' +
        '<circle cx="33.5" cy="49.3" r="1.2" fill="#FFFFFF"/>' +
        '<circle cx="63.5" cy="49.3" r="1.2" fill="#FFFFFF"/>' +
        '<polygon points="46,59 54,59 50,63" fill="#E88488"/>' +
        '<path d="M44 66 Q50 71 50 63 Q50 71 56 66" fill="none" stroke="#3D2C2E" stroke-width="2.4" stroke-linecap="round"/>' +
        '<circle cx="50" cy="86" r="5.5" fill="#F7C948" stroke="#3D2C2E" stroke-width="2.2"/>' +
        '<circle cx="50" cy="87" r="1.3" fill="#3D2C2E"/>' +
        '</svg>',
    },
    {
      id: 'bengal',
      name: 'Bengal',
      svg:
        '<svg class="mark-cat" viewBox="0 0 100 100" data-cat-face="bengal" aria-label="Bengal cat">' +
        '<path d="M18 44 L14 13 L42 29 Z" fill="#D99B4E" stroke="#3D2C2E" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M82 44 L86 13 L58 29 Z" fill="#D99B4E" stroke="#3D2C2E" stroke-width="3.5" stroke-linejoin="round"/>' +
        '<path d="M22 37 L20 21 L36 30 Z" fill="#F3D1A0"/>' +
        '<path d="M78 37 L80 21 L64 30 Z" fill="#F3D1A0"/>' +
        '<ellipse cx="50" cy="56" rx="36" ry="30" fill="#D99B4E" stroke="#3D2C2E" stroke-width="3.5"/>' +
        '<circle cx="32" cy="36" r="3.5" fill="#6E441F"/>' +
        '<circle cx="50" cy="33" r="3.8" fill="#6E441F"/>' +
        '<circle cx="68" cy="36" r="3.5" fill="#6E441F"/>' +
        '<circle cx="22" cy="58" r="3.2" fill="#6E441F"/>' +
        '<circle cx="78" cy="58" r="3.2" fill="#6E441F"/>' +
        '<ellipse cx="50" cy="66" rx="14" ry="10" fill="#FFF4E2"/>' +
        '<ellipse cx="36" cy="51" rx="5.2" ry="5.2" fill="#77B955" stroke="#3D2C2E" stroke-width="2"/>' +
        '<ellipse cx="64" cy="51" rx="5.2" ry="5.2" fill="#77B955" stroke="#3D2C2E" stroke-width="2"/>' +
        '<ellipse cx="36" cy="51" rx="1.8" ry="3.4" fill="#2D2224"/>' +
        '<ellipse cx="64" cy="51" rx="1.8" ry="3.4" fill="#2D2224"/>' +
        '<circle cx="34.5" cy="49.2" r="1.2" fill="#FFFBF5"/>' +
        '<circle cx="62.5" cy="49.2" r="1.2" fill="#FFFBF5"/>' +
        '<polygon points="46,60 54,60 50,64" fill="#B55240"/>' +
        '<path d="M43 68 Q50 73 50 64 Q50 73 57 68" fill="none" stroke="#3D2C2E" stroke-width="2.6" stroke-linecap="round"/>' +
        '</svg>',
    },
    {
      id: 'ragdoll',
      name: 'Ragdoll',
      svg:
        '<svg class="mark-cat" viewBox="0 0 100 100" data-cat-face="ragdoll" aria-label="Ragdoll cat">' +
        '<path d="M18 45 L14 14 L43 29 Z" fill="#8C7A74" stroke="#3D2C2E" stroke-width="3.2" stroke-linejoin="round"/>' +
        '<path d="M82 45 L86 14 L57 29 Z" fill="#8C7A74" stroke="#3D2C2E" stroke-width="3.2" stroke-linejoin="round"/>' +
        '<ellipse cx="50" cy="56" rx="37" ry="31" fill="#FCF9F4" stroke="#3D2C2E" stroke-width="3.2"/>' +
        '<path d="M16 48 Q26 28 45 34 Q42 52 24 58 Z" fill="#A6958E" opacity="0.85"/>' +
        '<path d="M84 48 Q74 28 55 34 Q58 52 76 58 Z" fill="#A6958E" opacity="0.85"/>' +
        '<circle cx="36" cy="52" r="5.5" fill="#5CB8F6" stroke="#2D4A6B" stroke-width="1.8"/>' +
        '<circle cx="64" cy="52" r="5.5" fill="#5CB8F6" stroke="#2D4A6B" stroke-width="1.8"/>' +
        '<circle cx="36.5" cy="52" r="2.3" fill="#1D324D"/>' +
        '<circle cx="64.5" cy="52" r="2.3" fill="#1D324D"/>' +
        '<circle cx="34.7" cy="50.2" r="1.4" fill="#FFFFFF"/>' +
        '<circle cx="62.7" cy="50.2" r="1.4" fill="#FFFFFF"/>' +
        '<ellipse cx="26" cy="63" rx="5.5" ry="3.2" fill="#F4A29E" opacity="0.65"/>' +
        '<ellipse cx="74" cy="63" rx="5.5" ry="3.2" fill="#F4A29E" opacity="0.65"/>' +
        '<polygon points="46,60 54,60 50,64" fill="#F2949C"/>' +
        '<path d="M43 68 Q50 74 50 64 Q50 74 57 68" fill="none" stroke="#3D2C2E" stroke-width="2.5" stroke-linecap="round"/>' +
        '</svg>',
    },
  ];

  const FACE_BY_ID = new Map(CAT_FACES.map((face) => [face.id, face]));

  function getCatSvg(faceId) {
    const face = FACE_BY_ID.get(faceId);
    return face ? face.svg : CAT_FACES[0].svg;
  }

  function pickUnusedFaceId(usedFaceIds, seedHint) {
    const used =
      usedFaceIds instanceof Set
        ? usedFaceIds
        : new Set(usedFaceIds ? Array.from(usedFaceIds) : []);
    const count = CAT_FACES.length;
    const start = Math.abs((seedHint || 0) | 0) % count;

    for (let i = 0; i < count; i++) {
      const candidate = CAT_FACES[(start + i) % count];
      if (!used.has(candidate.id)) {
        return candidate.id;
      }
    }

    return CAT_FACES[start].id;
  }

  const CHONKY_X_SVG =
    '<svg class="mark-x-svg" viewBox="0 0 100 100" aria-label="Excluded">' +
    '<line x1="24" y1="24" x2="76" y2="76" stroke="currentColor" stroke-width="26" stroke-linecap="round"/>' +
    '<line x1="76" y1="24" x2="24" y2="76" stroke="currentColor" stroke-width="26" stroke-linecap="round"/>' +
    '</svg>';

  const SILHOUETTE_MOTIFS = [
    '<path d="M22 52 Q36 44 50 52 T78 52 M24 68 Q38 60 52 68 T76 68" fill="none" stroke="rgba(0,0,0,0.12)" stroke-width="5" stroke-linecap="round"/>',
    '<circle cx="62" cy="64" r="9" fill="rgba(0,0,0,0.12)"/><circle cx="51" cy="52" r="4" fill="rgba(0,0,0,0.12)"/><circle cx="62" cy="49" r="4" fill="rgba(0,0,0,0.12)"/><circle cx="72" cy="54" r="4" fill="rgba(0,0,0,0.12)"/>',
    '<circle cx="34" cy="62" r="10" fill="none" stroke="rgba(0,0,0,0.12)" stroke-width="5"/><circle cx="66" cy="62" r="10" fill="none" stroke="rgba(0,0,0,0.12)" stroke-width="5"/>',
    '<polygon points="32,48 44,68 20,68" fill="rgba(0,0,0,0.11)"/><polygon points="56,48 68,68 44,68" fill="rgba(0,0,0,0.11)"/><polygon points="74,48 84,68 64,68" fill="rgba(0,0,0,0.11)"/>',
    '<path d="M26 70 Q38 44 74 44 Q64 72 26 70 Z" fill="rgba(0,0,0,0.12)"/>',
    '<polygon points="50,38 68,58 50,78 32,58" fill="none" stroke="rgba(0,0,0,0.12)" stroke-width="5"/>',
    '<path d="M50 38 L55 52 L70 52 L58 61 L62 75 L50 66 L38 75 L42 61 L30 52 L45 52 Z" fill="rgba(0,0,0,0.11)"/>',
    '<circle cx="50" cy="58" r="15" fill="rgba(0,0,0,0.1)"/>',
    '<circle cx="50" cy="62" r="13" fill="rgba(0,0,0,0.11)"/><circle cx="50" cy="44" r="4.5" fill="rgba(0,0,0,0.11)"/>',
    '<circle cx="36" cy="52" r="7" fill="rgba(0,0,0,0.11)"/><circle cx="64" cy="66" r="7" fill="rgba(0,0,0,0.11)"/>',
    '<path d="M24 72 L72 34 M42 78 L80 48" stroke="rgba(0,0,0,0.11)" stroke-width="6" stroke-linecap="round"/>',
    '<rect x="34" y="44" width="32" height="28" rx="8" fill="none" stroke="rgba(0,0,0,0.12)" stroke-width="5"/>',
    '<path d="M50 42 V74 M34 58 H66" stroke="rgba(0,0,0,0.12)" stroke-width="6" stroke-linecap="round"/>',
  ];

  function getRegionSilhouetteSvg(regIdx) {
    const motif = SILHOUETTE_MOTIFS[regIdx % SILHOUETTE_MOTIFS.length];
    return (
      '<svg class="tray-silhouette" viewBox="0 0 100 100" aria-hidden="true">' +
      `<path d="M18 46 L14 14 L42 30 Z" fill="var(--reg-${regIdx})" stroke="var(--reg-${regIdx})" stroke-width="6" stroke-linejoin="round"/>` +
      `<path d="M82 46 L86 14 L58 30 Z" fill="var(--reg-${regIdx})" stroke="var(--reg-${regIdx})" stroke-width="6" stroke-linejoin="round"/>` +
      `<ellipse cx="50" cy="58" rx="38" ry="31" fill="var(--reg-${regIdx})"/>` +
      motif +
      '</svg>'
    );
  }

  const RED_X_OVERLAY_SVG =
    '<svg class="mistake-red-x" viewBox="0 0 100 100" aria-hidden="true">' +
    '<line x1="16" y1="16" x2="84" y2="84" stroke="#E02D2D" stroke-width="18" stroke-linecap="round"/>' +
    '<line x1="84" y1="16" x2="16" y2="84" stroke="#E02D2D" stroke-width="18" stroke-linecap="round"/>' +
    '</svg>';

  const SKULL_CAT_SVG =
    '<svg class="mark-cat-skull" viewBox="0 0 100 100" data-cat-skull="true" aria-label="Cat skull">' +
    '<path d="M21 44 L15 14 L41 29 Z" fill="#F9F6F0" stroke="#2D2224" stroke-width="4" stroke-linejoin="round"/>' +
    '<path d="M79 44 L85 14 L59 29 Z" fill="#F9F6F0" stroke="#2D2224" stroke-width="4" stroke-linejoin="round"/>' +
    '<path d="M24 38 L21 23 L35 31 Z" fill="#D8CFC6"/>' +
    '<path d="M76 38 L79 23 L65 31 Z" fill="#D8CFC6"/>' +
    '<path d="M16 54 C16 33 31 24 50 24 C69 24 84 33 84 54 C84 68 75 74 68 77 L66 87 C66 90 63 91 60 91 L40 91 C37 91 34 90 34 87 L32 77 C25 74 16 68 16 54 Z" fill="#F9F6F0" stroke="#2D2224" stroke-width="4" stroke-linejoin="round"/>' +
    '<ellipse cx="35" cy="54" rx="9.5" ry="10.5" transform="rotate(-8 35 54)" fill="#2D2224"/>' +
    '<ellipse cx="65" cy="54" rx="9.5" ry="10.5" transform="rotate(8 65 54)" fill="#2D2224"/>' +
    '<circle cx="32.5" cy="50.5" r="2.2" fill="#F9F6F0" opacity="0.65"/>' +
    '<circle cx="62.5" cy="50.5" r="2.2" fill="#F9F6F0" opacity="0.65"/>' +
    '<path d="M50 61 L44.5 70 C44 71 45 72.5 46.5 72.5 L53.5 72.5 C55 72.5 56 71 55.5 70 Z" fill="#2D2224"/>' +
    '<line x1="42" y1="81" x2="42" y2="90" stroke="#2D2224" stroke-width="3.2" stroke-linecap="round"/>' +
    '<line x1="50" y1="81" x2="50" y2="90" stroke="#2D2224" stroke-width="3.2" stroke-linecap="round"/>' +
    '<line x1="58" y1="81" x2="58" y2="90" stroke="#2D2224" stroke-width="3.2" stroke-linecap="round"/>' +
    '<line x1="36" y1="81" x2="64" y2="81" stroke="#2D2224" stroke-width="2.6" stroke-linecap="round"/>' +
    '</svg>';

  const api = {
    CAT_FACES,
    CHONKY_X_SVG,
    RED_X_OVERLAY_SVG,
    SKULL_CAT_SVG,
    getCatSvg,
    getRegionSilhouetteSvg,
    pickUnusedFaceId,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.MauDokuCats = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
