import { suggestionDetails } from './suggestion-evidence.js'

export default function SuggestionDetails({ description }) {
  const detail = suggestionDetails(description)
  return <>
    <p className="event-instructions">{detail.description}</p>
    {detail.photo && <p>
      <a className="secondary-btn" href={detail.photo} target="_blank" rel="noopener noreferrer nofollow ugc">
        View external location photo
      </a>{' '}
      <small>{new URL(detail.photo).hostname} · Opens in a new tab</small>
    </p>}
  </>
}
