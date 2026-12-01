import { useEffect, useState } from 'react';

/** Whether a section with this id is on the page (checked once everything has rendered). Lets the nav and
 *  footer show "The Experience" as soon as Tyler's section (id="experience") lands, with no other change. */
export function useSection(id) {
  const [has, setHas] = useState(false);
  useEffect(() => setHas(!!document.getElementById(id)), [id]);
  return has;
}
