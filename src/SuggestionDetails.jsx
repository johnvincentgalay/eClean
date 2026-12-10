import {suggestionDetails} from './suggestion-evidence.js'
export default function SuggestionDetails({description}){
 const detail=suggestionDetails(description)
 return <><p className="event-instructions">{detail.description}</p>{detail.photo&&<p><a className="secondary-btn" href={detail.photo} target="_blank" rel="noopener noreferrer">View external location photo</a></p>}</>
}
