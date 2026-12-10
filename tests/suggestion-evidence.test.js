import test from 'node:test'
import assert from 'node:assert/strict'
import {suggestionDescription,suggestionDetails} from '../src/suggestion-evidence.js'
test('optional suggestion evidence requires HTTPS and consent',()=>{
 const description='Visible litter in a public area.'
 assert.throws(()=>suggestionDescription(description,'https://example.org/photo',false))
 assert.throws(()=>suggestionDescription(description,'javascript:alert(1)',true))
 assert.equal(suggestionDescription(description,'',false),description)
 assert.deepEqual(suggestionDetails(suggestionDescription(description,'https://example.org/photo',true)),{description,photo:'https://example.org/photo'})
})
test('legacy plain-text suggestions are unchanged',()=>{
 assert.deepEqual(suggestionDetails('Existing description'),{description:'Existing description',photo:null})
})
