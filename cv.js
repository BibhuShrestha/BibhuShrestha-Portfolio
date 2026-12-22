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

function buildPdf(Pdf, data) {
  const pdf = new Pdf({ format: 'a4', unit: 'pt', compress: true, putOnlyUsedFonts: true });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 52;
  const available = pageWidth - margin * 2;
  const ink = '#1B1930';
  const muted = '#514D63';
  const accent = '#4938D0';
  let y = 54;

  pdf.setProperties({ title: data.name + ' CV', author: data.name, subject: 'Curriculum vitae' });

  function makeSpace(height) {
    if (y + height <= pageHeight - margin) return;
    pdf.addPage();
    y = 54;
  }

  function write(value, { size = 10.5, bold = false, color = ink, url } = {}) {
    if (!value) return;
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');
    pdf.setFontSize(size);
    pdf.setTextColor(color);
    const leading = size * 1.38;
    for (const line of pdf.splitTextToSize(value, available)) {
      makeSpace(leading);
      pdf.text(line, margin, y);
      if (url) pdf.link(margin, y - size, pdf.getTextWidth(line), leading, { url });
      y += leading;
    }
  }

  function section(label) {
    y += 13;
    makeSpace(48);
    write(label, { size: 11, bold: true, color: accent });
    pdf.setDrawColor('#DED9E9');
    pdf.setLineWidth(.55);
    pdf.line(margin, y - 8, pageWidth - margin, y - 8);
    y += 6;
  }

  write(data.name, { size: 32, bold: true });
  write(data.roles, { size: 12, bold: true, color: accent });
  if (data.contacts.length) {
    let x = margin;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(accent);
    for (const contact of data.contacts) {
      pdf.textWithLink(contact.title, x, y, { url: contact.url });
      x += pdf.getTextWidth(contact.title) + 18;
    }
    y += 16;
  }

  if (data.bio) {
    section('PROFILE');
    write(data.bio);
  }

  section('EDUCATION');
  for (const item of data.education) {
    makeSpace(52);
    write([item.title, item.status].filter(Boolean).join(' | '), { size: 11, bold: true });
    write(item.institution, { color: muted });
    write(item.description);
    y += 7;
  }

  section('PROJECTS');
  for (const item of data.projects) {
    makeSpace(40);
    write(item.title, { size: 11, bold: true, color: item.url ? accent : ink, url: item.url });
    write(item.description);
    y += 6;
  }

  section('TECHNICAL SKILLS');
  for (const item of data.skills) {
    write([item.title, item.description].filter(Boolean).join(' | '));
  }

  return pdf;
}

export async function downloadPortfolioCv(ready, filename) {
  const [Pdf] = await Promise.all([loadPdfLibrary(), ready]);
  const pdf = buildPdf(Pdf, readPortfolio());
  await pdf.save(filename, { returnPromise: true });
}
