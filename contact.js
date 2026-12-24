// Fill in the values below. A row with an empty href stays hidden.
const CONTACT = [
  { label: 'Email', text: '', href: '' },
  { label: 'LinkedIn', text: 'vignatyshyn', href: 'https://www.linkedin.com/in/vignatyshyn' },
];
{
  const box = document.getElementById('ways');
  for (const c of CONTACT.filter(c => c.href)) {
    const row = document.createElement('a'); row.href = c.href;
    const l = document.createElement('span'); l.textContent = c.label;
    const v = document.createElement('strong'); v.textContent = c.text;
    row.append(l, v); box.append(row);
  }
}
