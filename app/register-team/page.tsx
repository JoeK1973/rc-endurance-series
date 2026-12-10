import TeamRegistrationCard from "@/components/TeamRegistrationCard";

export default function RegisterTeamPage() {
  return (
    <>
      <div className="pageHeading">
        <div className="eyebrow">DRIVER AREA / NEW TEAM</div>
        <h1>Register a team</h1>
        <p className="muted">Apply to register a team in the RC Endurance Series. Series admins review every application.</p>
      </div>
      <ol className="teamSteps" aria-label="How team registration works">
        <li className="active"><span>1</span>Team details</li>
        <li><span>2</span>Admin review</li>
        <li><span>3</span>Build your line-up</li>
      </ol>
      <TeamRegistrationCard />
    </>
  );
}
