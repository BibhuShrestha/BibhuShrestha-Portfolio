let pdfLibrary;

function loadPdfLibrary() {
  pdfLibrary ??= new Promise((resolve, reject) => {
    if (window.jspdf?.jsPDF) {
      resolve(window.jspdf.jsPDF);
      return;
    }
    const script = document.createElement('script');
    script.src = new URL('./jspdf-4.2.1.umd.min.js', import.meta.url).href;
    script.addEventListener('load', () => {
      if (window.jspdf?.jsPDF) resolve(window.jspdf.jsPDF);
      else reject(new Error('PDF library did not initialize.'));
    }, { once: true });
    script.addEventListener('error', () => {
      script.remove();
      reject(new Error('PDF library could not load.'));
    }, { once: true });
    document.head.append(script);
  }).catch((error) => {
    pdfLibrary = undefined;
    throw error;
  });
  return pdfLibrary;
}

function text(node) {
  return node?.textContent
    .replace(/[↗↓]/g, '')
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/[·•]/g, '|')
    .replace(/\s+/g, ' ')
    .trim() ?? '';
}

function publicLink(anchor, allowedHosts) {
  if (!anchor?.href) return null;
  const url = new URL(anchor.href);
  if (url.protocol !== 'https:' || url.username || url.password || !allowedHosts.includes(url.hostname)) return null;
  return url.href;
}

function readPortfolio() {
  const find = (selector) => document.querySelector(selector);
  const education = [...document.querySelectorAll('#educationList .education-card')].map((card) => ({
    title: text(card.querySelector('h3')),
    status: text(card.querySelector('.education-year')),
    institution: text(card.querySelector('.education-institution')),
    description: text(card.querySelector('.education-description'))
  }));
  const skills = [...document.querySelectorAll('#skills .skill-card')].map((card) => ({
    title: text(card.querySelector('h3')),
    description: [...card.querySelectorAll('li')].map(text).join(', ')
  }));
  const projects = [...document.querySelectorAll('#projectsGrid .project-card')].map((card) => ({
    title: text(card.querySelector('h3')),
    url: publicLink(card.querySelector('h3 a'), ['github.com']),
    description: text(card.querySelector('.project-description'))
  }));
  const contacts = [...document.querySelectorAll('#about .social-links a')]
    .map((anchor) => ({ title: text(anchor), url: publicLink(anchor, ['github.com', 'www.linkedin.com', 'linkedin.com']) }))
    .filter(({ url }) => url);

  return {
    name: text(find('#heroName')),
    roles: text(find('#heroTitle')),
    bio: text(find('#heroBio')),
    education, skills, projects, contacts
  };
}

function summarize(value, length) {
  if (value.length <= length) return value;
  const preview = value.slice(0, length);
  const boundary = preview.lastIndexOf(' ');
  return (boundary > length / 2 ? preview.slice(0, boundary) : preview).trim() + '...';
}

function buildPdf(Pdf, data, kind) {
  const pdf = new Pdf({ format: 'a4', unit: 'pt', compress: true, putOnlyUsedFonts: true });
  const isResume = kind === 'resume';
  const heading = isResume ? 'RÉSUMÉ' : 'CURRICULUM VITAE';
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 52;
  const available = pageWidth - margin * 2;
  const headerInk = '#000000';
  const ink = '#182430';
  const muted = '#475761';
  const accent = '#215A49';
  let y = 54;

  pdf.setProperties({ title: data.name + (isResume ? ' Résumé' : ' CV'), author: data.name, subject: heading });

  function makeSpace(height) {
    if (y + height <= pageHeight - margin) return;
    pdf.addPage();
    y = 54;
  }

  function write(value, { size = 10.5, bold = false, color = ink, url, width = available } = {}) {
    if (!value) return;
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setFontSize(size);
    pdf.setTextColor(color);
    const leading = size * 1.38;
    for (const line of pdf.splitTextToSize(value, width)) {
      makeSpace(leading);
      pdf.text(line, margin, y);
      if (url) pdf.link(margin, y - size, pdf.getTextWidth(line), leading, { url });
      y += leading;
    }
  }

  function section(label) {
    y += 8;
    makeSpace(48);
    pdf.setDrawColor('#ABBEB6');
    pdf.setLineWidth(.55);
    pdf.line(margin, y - 5, pageWidth - margin, y - 5);
    y += 9;
    write(label, { size: 10.5, bold: true, color: accent });
    y += 2;
  }

  function education() {
    section('EDUCATION');
    const entries = isResume ? data.education.slice(0, 2) : data.education;
    for (const item of entries) {
      makeSpace(52);
      const shortStatus = item.status && item.status.length <= 26;
      if (shortStatus) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(9.5);
        pdf.setTextColor(muted);
        pdf.text(item.status, pageWidth - margin, y, { align: 'right' });
      }
      write(item.title, { size: 11, bold: true, width: shortStatus ? available - 125 : available });
      if (!shortStatus) write(item.status, { size: 9.5, color: muted });
      write(item.institution, { color: muted });
      if (!isResume) write(item.description);
      y += 6;
    }
  }

  function projects() {
    section(isResume ? 'SELECTED PROJECTS' : 'PROJECTS');
    const entries = isResume ? data.projects.slice(0, 3) : data.projects;
    for (const item of entries) {
      makeSpace(40);
      write(item.title, { size: 11, bold: true, color: item.url ? accent : ink, url: item.url });
      write(isResume ? summarize(item.description, 160) : item.description);
      y += 6;
    }
  }

  write(data.name, { size: 30, bold: true, color: headerInk });
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(headerInk);
  pdf.text(heading, pageWidth - margin, y, { align: 'right' });
  write(data.roles, { size: 11.5, bold: true, color: headerInk, width: available - 125 });
  if (data.contacts.length) {
    let x = margin;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(headerInk);
    for (const contact of data.contacts) {
      pdf.textWithLink(contact.title, x, y, { url: contact.url });
      x += pdf.getTextWidth(contact.title) + 18;
    }
    y += 16;
  }

  if (data.bio) {
    if (isResume) section('PROFILE');
    else y += 5;
    write(isResume ? summarize(data.bio, 220) : data.bio);
  }

  if (isResume) {
    projects();
    education();
  } else {
    education();
    projects();
  }

  section('TECHNICAL SKILLS');
  for (const item of data.skills) {
    write([item.title, item.description].filter(Boolean).join(' | '));
  }

  return pdf;
}

export async function downloadPortfolioDocument(ready, kind, filename) {
  const [Pdf] = await Promise.all([loadPdfLibrary(), ready]);
  const pdf = buildPdf(Pdf, readPortfolio(), kind);
  await pdf.save(filename, { returnPromise: true });
}
