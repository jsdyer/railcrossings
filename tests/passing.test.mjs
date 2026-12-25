import test from 'node:test';
import assert from 'node:assert/strict';
import {compare, choicesFor, passingLink} from '../web/passing-model.mjs';

function row(id,road='Main',authority='Langley',trains='0',access='Public'){
  return {
    t:road,a:authority,point:[49,-120+Number(id)],
    d:[['Crossing number',id],['Access',access],['Reported trains per day',trains],['Reported vehicles per day','100']]
  };
}

test('automatic sets require the same named road and authority, both estimates and usable public positions',()=>{
  const rows=[row('2'),row('1'),row('3','Broad'),row('4','Main','Elsewhere'),
    row('5','Main','Langley',''),row('6','Main','Langley','1','Private'),
    {...row('7'),point:null},row('8','Main','Unknown'),row('9','Main','Unknown')];
  const sets=choicesFor(rows,'BC');
  assert.deepEqual([...sets.keys()],['1.2']);
  assert.equal(sets.get('1.2').direction,'West to east');
  assert.deepEqual(compare(sets.get('1.2').rows,'trains').widths,[0,0]);
  assert.equal(choicesFor([1,2,3,4].map(i=>row(String(i))),'BC').size,0);
});

test('a featured set can combine spellings but must still match each record and region',()=>{
  const line={area:'BC',label:'Main',authority:'Langley',points:[['1','Main'],['2','Main St']]};
  const rows=[row('1'),{...row('2','Main St'),point:[56,-119]}];
  const choice=choicesFor(rows,'BC',[line]).get('2.1');
  assert.equal(choice.example,true);
  assert.equal(choice.direction,'North to south');
  assert.equal(choicesFor(rows,'AB',[line]).size,0);
  assert.equal(choicesFor([row('1'),row('2','Renamed')],'BC',[line]).size,0);
  assert.equal(choicesFor([row('1'),row('2','Main St','Other')],'BC',[line]).size,0);
  assert.equal(passingLink('BC',choice.id,'vehicles'),'?area=BC&line=2.1&count=vehicles#passing');
});

test('a tie for trains can hide the leader for vehicles',()=>{
  const rows=[{trains:4,vehicles:18004},{trains:39.86,vehicles:3208},{trains:39.86,vehicles:3612}];
  const result=compare(rows,'trains');
  assert.deepEqual(result.leaders,rows.slice(1));
  assert.equal(result.winners[0],rows[0]);
  assert.deepEqual(result.widths.slice(1),[100,100]);
  assert.equal(compare(rows,'vehicles').widths[0],100);
  assert.throws(()=>compare(rows,'other'),RangeError);
});
